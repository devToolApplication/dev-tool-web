import { DestroyRef, Injectable, inject, signal } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { InstrumentsApiService } from '../api/instruments-api.service';
import { RunsApiService } from '../api/runs-api.service';
import type { Run } from '../models/run/run.model';

/** Danh sách lựa chọn cho thanh công cụ Chart: các coin và run gần đây. Lỗi tải → danh sách rỗng, không chặn màn. */
@Injectable()
export class ChartChoicesStore {
  private readonly instrumentsApi = inject(InstrumentsApiService);
  private readonly runsApi = inject(RunsApiService);
  private readonly destroyRef = inject(DestroyRef);

  private readonly _symbols = signal<readonly string[]>([]);
  readonly symbols = this._symbols.asReadonly();
  private readonly _runs = signal<readonly Run[]>([]);
  readonly runs = this._runs.asReadonly();

  load(): void {
    this.instrumentsApi
      .searchInstruments({ size: 100 })
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe({ next: (p) => this._symbols.set(p.items.map((i) => i.symbol)), error: () => this._symbols.set([]) });
    this.runsApi
      .searchRuns({ size: 20 })
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe({ next: (p) => this._runs.set(p.items), error: () => this._runs.set([]) });
  }
}
