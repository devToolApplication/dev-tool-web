import { HttpErrorResponse } from '@angular/common/http';
import { DestroyRef, Injectable, computed, inject, signal } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { extractErrorMessage } from '@core/http/error-message';
import { I18nService } from '@core/i18n/i18n.service';
import { ToastService } from '@core/notifications/toast.service';
import type { Observable } from 'rxjs';
import { MachinesApiService } from '../api/machines-api.service';
import type { Machine } from '../models/machine.model';
import type { Rental } from '../models/rental.model';
import { TtsProfilesApiService } from '../api/tts-profiles-api.service';

const ERROR_KEYS: Readonly<Record<string, string>> = {
  TOOL_13: 'toolMcrs.machines.error.notConfigured',
  TOOL_14: 'toolMcrs.machines.error.provider',
  TOOL_15: 'toolMcrs.machines.error.gone',
};

/** Máy GPU đang thuê. Vast là nguồn sự thật nên sau mỗi lệnh đều tải lại. */
@Injectable()
export class MachinesStore {
  private readonly api = inject(MachinesApiService);
  private readonly rentalApi = inject(TtsProfilesApiService);
  private readonly toast = inject(ToastService);
  private readonly i18n = inject(I18nService);
  private readonly destroyRef = inject(DestroyRef);
  private seq = 0;

  private readonly _machines = signal<readonly Machine[]>([]);
  readonly machines = this._machines.asReadonly();
  private readonly _loading = signal(false);
  readonly loading = this._loading.asReadonly();
  private readonly _error = signal<string | null>(null);
  readonly error = this._error.asReadonly();
  private readonly _busyId = signal<number | null>(null);
  readonly busyId = this._busyId.asReadonly();

  private readonly _rentals = signal<readonly Rental[]>([]);
  /** Lượt thuê mới nhất của mỗi máy, theo số máy ở Vast. */
  readonly rentalByMachine = computed(() => {
    const oldestFirst = [...this._rentals()].sort((a, b) => a.createdAt.localeCompare(b.createdAt));
    return new Map(
      oldestFirst.flatMap((rental) => (rental.instanceId === null ? [] : [[rental.instanceId, rental] as const])),
    );
  });

  /** Giá mỗi giờ của các máy đang tính tiền giờ (đang chạy, đang khởi động). */
  readonly hourlyTotal = computed(() =>
    this._machines()
      .filter((row) => row.status === 'RUNNING' || row.status === 'STARTING')
      .reduce((total, row) => total + row.pricePerHour, 0),
  );

  load(): void {
    const seq = ++this.seq;
    this._loading.set(true);
    this._error.set(null);
    this.loadRentals(seq);
    this.api
      .list()
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe({
        next: (machines) => {
          if (seq !== this.seq) return;
          this._machines.set(machines);
          this._loading.set(false);
        },
        error: (error: unknown) => {
          if (seq !== this.seq) return;
          this._machines.set([]);
          this._error.set(this.message(error, 'toolMcrs.machines.error.load'));
          this._loading.set(false);
        },
      });
  }

  /** Lượt thuê chỉ là thông tin thêm: lỗi ở đây không che danh sách máy, nhưng phải báo. */
  private loadRentals(seq: number): void {
    this.rentalApi
      .rentals()
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe({
        next: (rentals) => {
          if (seq === this.seq) this._rentals.set(rentals);
        },
        error: () => {
          if (seq !== this.seq) return;
          this._rentals.set([]);
          this.toast.error(this.i18n.t('toolMcrs.machines.error.rentals'));
        },
      });
  }

  stop(id: number): Promise<boolean> {
    return this.run(id, () => this.api.stop(id), 'toolMcrs.machines.stopped');
  }

  destroy(id: number): Promise<boolean> {
    return this.run(id, () => this.api.destroy(id), 'toolMcrs.machines.destroyed');
  }

  private run(id: number, command: () => Observable<void>, doneKey: string): Promise<boolean> {
    if (this._busyId() !== null) return Promise.resolve(false);
    this._busyId.set(id);
    return new Promise<boolean>((resolve) => {
      const finish = (ok: boolean) => {
        this._busyId.set(null);
        this.load();
        resolve(ok);
      };
      command()
        .pipe(takeUntilDestroyed(this.destroyRef))
        .subscribe({
          next: () => {
            this.toast.success(this.i18n.t(doneKey));
            finish(true);
          },
          error: (error: unknown) => {
            this.toast.error(this.i18n.t(this.message(error, 'toolMcrs.machines.error.command')));
            finish(false);
          },
        });
    });
  }

  /** Mã lỗi của tool-mcrs được dịch; lỗi khác giữ thông báo từ BE. */
  private message(error: unknown, fallback: string): string {
    const code =
      error instanceof HttpErrorResponse
        ? (error.error?.errorCode as string | undefined)
        : undefined;
    return (code && ERROR_KEYS[code]) || (extractErrorMessage(error) ?? fallback);
  }
}
