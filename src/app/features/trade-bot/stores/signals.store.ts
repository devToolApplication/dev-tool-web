import { DOCUMENT } from '@angular/common';
import { DestroyRef, Injectable, computed, inject, signal } from '@angular/core';
import { takeUntilDestroyed, toObservable } from '@angular/core/rxjs-interop';
import { EMPTY, switchMap, timer } from 'rxjs';
import { extractErrorMessage } from '@core/http/error-message';
import { TRADE_BOT_REALTIME } from '../../../core/integrations/stomp/realtime-client';
import { SignalsApiService } from '../api/signals-api.service';
import type { LiveSummaryRow, Signal, SignalSearchCriteria } from '../models/signal/signal.model';
import { SIGNAL_OPEN } from '../models/signal/signal.model';
import { SIGNALS_PAGE_SIZE, matchesCriteria } from '../pages/signals/signals.vm';

export const SIGNAL_NEW_HIGHLIGHT_MS = 5000;
export const SIGNALS_POLL_MS = 30_000;

/** Tín hiệu: lịch sử phân trang, đang mở, tổng hợp thực tế/ngoài mẫu; chèn realtime và polling dự phòng. */
@Injectable()
export class SignalsStore {
  private readonly api = inject(SignalsApiService);
  private readonly realtime = inject(TRADE_BOT_REALTIME);
  private readonly destroyRef = inject(DestroyRef);
  private readonly doc = inject(DOCUMENT);
  private seq = 0;
  private criteria: SignalSearchCriteria = {};
  private readonly timers = new Set<ReturnType<typeof setTimeout>>();

  private readonly _rows = signal<readonly Signal[]>([]);
  readonly rows = this._rows.asReadonly();
  private readonly _page = signal({ page: 0, size: SIGNALS_PAGE_SIZE, totalElements: 0 });
  readonly page = this._page.asReadonly();
  private readonly _open = signal<readonly Signal[]>([]);
  readonly open = this._open.asReadonly();
  private readonly _liveSummary = signal<readonly LiveSummaryRow[]>([]);
  readonly liveSummary = this._liveSummary.asReadonly();
  private readonly _summaryError = signal<string | null>(null);
  readonly summaryError = this._summaryError.asReadonly();
  private readonly _newCount = signal(0);
  readonly newCount = this._newCount.asReadonly();
  private readonly _isLoading = signal(false);
  readonly isLoading = this._isLoading.asReadonly();
  private readonly _error = signal<string | null>(null);
  readonly error = this._error.asReadonly();
  private readonly _hasLoaded = signal(false);
  readonly hasLoaded = this._hasLoaded.asReadonly();
  private readonly fresh = signal<ReadonlySet<string>>(new Set());

  readonly pendingCount = computed(() => this.open().filter((s) => s.status === 'PENDING_ENTRY').length);
  readonly enteredCount = computed(() => this.open().filter((s) => s.status === 'ENTERED').length);
  readonly fallback = this.realtime.fallback;

  constructor() {
    this.realtime
      .watch<Record<string, unknown>>('/topic/signals')
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe((d) => this.onRealtime(d));
    toObservable(this.realtime.fallback)
      .pipe(
        switchMap((on) => (on ? timer(SIGNALS_POLL_MS, SIGNALS_POLL_MS) : EMPTY)),
        takeUntilDestroyed(this.destroyRef),
      )
      .subscribe(() => {
        if (this.doc.visibilityState === 'visible') this.refresh();
      });
    this.destroyRef.onDestroy(() => this.timers.forEach((t) => clearTimeout(t)));
  }

  /** Tin realtime của BE chỉ có `signalId` nên phải tải tín hiệu đầy đủ. */
  private onRealtime(d: Record<string, unknown>): void {
    const id = d['signalId'];
    if (typeof id !== 'string') return;
    this.api
      .getSignal(id)
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe({ next: (s) => this.onSignal(s), error: () => this._newCount.update((n) => n + 1) });
  }

  isNew(id: string): boolean {
    return this.fresh().has(id);
  }

  loadHistory(c: SignalSearchCriteria): void {
    this.criteria = c;
    const seq = ++this.seq;
    this._isLoading.set(true);
    this._error.set(null);
    if (!c.page) this._newCount.set(0);
    this.api.searchSignals(c).subscribe({
      next: (p) => {
        if (seq !== this.seq) return;
        this._rows.set(p.items);
        this._page.set({ page: p.page, size: p.size, totalElements: p.totalElements });
        this._isLoading.set(false);
        this._hasLoaded.set(true);
      },
      error: (e: unknown) => {
        if (seq !== this.seq) return;
        this._rows.set([]);
        this._error.set(extractErrorMessage(e) ?? 'tradeBot.signals.loadFailed');
        this._isLoading.set(false);
        this._hasLoaded.set(true);
      },
    });
  }

  loadOpen(): void {
    this.api.searchSignals({ status: SIGNAL_OPEN.join(','), size: 50 }).subscribe({ next: (p) => this._open.set(p.items), error: () => this._open.set([]) });
  }

  loadSummary(days = 30): void {
    this._summaryError.set(null);
    this.api.getLiveSummary(days).subscribe({ next: (r) => this._liveSummary.set(r), error: (e: unknown) => this._summaryError.set(extractErrorMessage(e) ?? 'tradeBot.signals.summaryFailed') });
  }

  /** Làm mới cả ba khối (polling dự phòng và nút "Có N tín hiệu mới"). */
  refresh(): void {
    this.loadHistory(this.criteria);
    this.loadOpen();
    this.loadSummary();
  }

  /** Tín hiệu từ realtime: khớp bộ lọc + trang 0 thì chèn đầu bảng (nổi bật 5 giây), còn lại chỉ tăng bộ đếm. */
  onSignal(s: Signal): void {
    const isOpen = SIGNAL_OPEN.includes(s.status);
    this._open.update((list) => {
      const rest = list.filter((x) => x.id !== s.id);
      return isOpen ? [s, ...rest] : rest;
    });
    if ((this.criteria.page ?? 0) === 0 && matchesCriteria(s, this.criteria)) {
      this._rows.update((list) => [s, ...list.filter((x) => x.id !== s.id)].slice(0, this.page().size));
      this._page.update((p) => ({ ...p, totalElements: p.totalElements + 1 }));
      this.fresh.update((f) => new Set(f).add(s.id));
      const t = setTimeout(() => {
        this.timers.delete(t);
        this.fresh.update((f) => {
          const n = new Set(f);
          n.delete(s.id);
          return n;
        });
      }, SIGNAL_NEW_HIGHLIGHT_MS);
      this.timers.add(t);
    } else {
      this._newCount.update((n) => n + 1);
    }
  }
}
