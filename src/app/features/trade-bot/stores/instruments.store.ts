import { DestroyRef, Injectable, inject, signal } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { extractErrorCode, extractErrorMessage } from '@core/http/error-message';
import { ToastService } from '@core/notifications/toast.service';
import { I18nService } from '@core/i18n/i18n.service';
import { InstrumentsApiService } from '../api/instruments-api.service';
import type { Instrument, InstrumentFees, InstrumentSearchCriteria, InstrumentStats } from '../models/instrument/instrument.model';
import { INSTRUMENTS_PAGE_SIZE } from '../pages/instruments/instruments.vm';

/** Coin và dữ liệu: danh sách phân trang, thống kê, bật/tắt lạc quan có hoàn tác, thêm coin, phí, tải lại. */
@Injectable()
export class InstrumentsStore {
  private readonly api = inject(InstrumentsApiService);
  private readonly destroyRef = inject(DestroyRef);
  private readonly toast = inject(ToastService);
  private readonly i18n = inject(I18nService);
  private seq = 0;
  private criteria: InstrumentSearchCriteria = {};

  readonly rows = signal<readonly Instrument[]>([]);
  readonly page = signal({ page: 0, size: INSTRUMENTS_PAGE_SIZE, totalElements: 0 });
  readonly stats = signal<InstrumentStats | null>(null);
  readonly statsError = signal<string | null>(null);
  readonly isLoading = signal(false);
  readonly error = signal<string | null>(null);
  readonly hasLoaded = signal(false);
  /** Mã coin đang chờ API bật/tắt (khoá công tắc để không bấm chồng). */
  readonly pending = signal<ReadonlySet<string>>(new Set());
  readonly isSaving = signal(false);
  /** Lỗi hiện ngay dưới ô nhập của dialog Thêm coin. */
  readonly addError = signal<string | null>(null);
  readonly formError = signal<string | null>(null);

  load(c: InstrumentSearchCriteria = this.criteria): void {
    this.criteria = c;
    const seq = ++this.seq;
    this.isLoading.set(true);
    this.error.set(null);
    this.api.searchInstruments({ ...c, size: INSTRUMENTS_PAGE_SIZE }).pipe(takeUntilDestroyed(this.destroyRef)).subscribe({
      next: (p) => {
        if (seq !== this.seq) return;
        this.rows.set(p.items);
        this.page.set({ page: p.page, size: p.size, totalElements: p.totalElements });
        this.isLoading.set(false);
        this.hasLoaded.set(true);
      },
      error: (e: unknown) => {
        if (seq !== this.seq) return;
        this.rows.set([]);
        this.error.set(extractErrorMessage(e) ?? 'tradeBot.instruments.loadFailed');
        this.isLoading.set(false);
        this.hasLoaded.set(true);
      },
    });
    this.loadStats();
  }

  loadStats(): void {
    this.statsError.set(null);
    this.api.getStats().pipe(takeUntilDestroyed(this.destroyRef)).subscribe({ next: (s) => this.stats.set(s), error: (e: unknown) => this.statsError.set(extractErrorMessage(e) ?? 'tradeBot.instruments.statsFailed') });
  }

  /** Bật/tắt: cập nhật ngay; API lỗi thì trả về trạng thái cũ và báo bằng toast. */
  /** Bật/tắt lạc quan; promise xong khi API trả lời (thành công hoặc đã hoàn tác) để UI đồng bộ lại công tắc. */
  toggle(id: string, active: boolean): Promise<void> {
    const before = this.rows().find((r) => r.id === id);
    if (!before || before.active === active || this.pending().has(id)) return Promise.resolve();
    this.patch(id, { active });
    this.setPending(id, true);
    return new Promise<void>((resolve) => {
      this.api.setActive(id, active).pipe(takeUntilDestroyed(this.destroyRef)).subscribe({
        next: (updated) => {
          this.setPending(id, false);
          this.patch(id, { active: updated.active });
          this.loadStats();
          resolve();
        },
        error: (e: unknown) => {
          this.setPending(id, false);
          this.patch(id, { active: before.active });
          this.toast.error(extractErrorMessage(e) ?? this.i18n.t('tradeBot.instruments.toggleFailed'));
          resolve();
        },
      });
    });
  }

  /** Thêm coin; `SYMBOL_NOT_FOUND` hiện tại ô nhập và dialog giữ nguyên. */
  add(symbol: string, onDone: () => void): void {
    this.isSaving.set(true);
    this.addError.set(null);
    this.api.addInstrument(symbol.trim().toUpperCase()).pipe(takeUntilDestroyed(this.destroyRef)).subscribe({
      next: () => {
        this.isSaving.set(false);
        this.load();
        onDone();
      },
      error: (e: unknown) => {
        this.isSaving.set(false);
        this.addError.set(extractErrorCode(e) === 'SYMBOL_NOT_FOUND' ? (extractErrorMessage(e) ?? 'tradeBot.instruments.symbolNotFound') : (extractErrorMessage(e) ?? 'tradeBot.instruments.addFailed'));
      },
    });
  }

  updateFees(id: string, fees: InstrumentFees, onDone: () => void): void {
    this.isSaving.set(true);
    this.formError.set(null);
    this.api.updateFees(id, fees).pipe(takeUntilDestroyed(this.destroyRef)).subscribe({
      next: (u) => {
        this.isSaving.set(false);
        this.patch(id, u);
        onDone();
      },
      error: (e: unknown) => {
        this.isSaving.set(false);
        this.formError.set(extractErrorMessage(e) ?? 'tradeBot.instruments.feesFailed');
      },
    });
  }

  resync(id: string, from: string, onDone: () => void): void {
    this.isSaving.set(true);
    this.formError.set(null);
    this.api.resync(id, from).pipe(takeUntilDestroyed(this.destroyRef)).subscribe({
      next: (u) => {
        this.isSaving.set(false);
        this.patch(id, u);
        this.loadStats();
        onDone();
      },
      error: (e: unknown) => {
        this.isSaving.set(false);
        this.formError.set(extractErrorMessage(e) ?? 'tradeBot.instruments.resyncFailed');
      },
    });
  }

  clearErrors(): void {
    this.addError.set(null);
    this.formError.set(null);
  }

  private patch(id: string, p: Partial<Instrument>): void {
    this.rows.update((list) => list.map((r) => (r.id === id ? { ...r, ...p } : r)));
  }

  private setPending(id: string, on: boolean): void {
    this.pending.update((s) => {
      const n = new Set(s);
      if (on) n.add(id);
      else n.delete(id);
      return n;
    });
  }
}
