import { DestroyRef, Injectable, computed, inject, signal } from '@angular/core';
import { takeUntilDestroyed, toObservable } from '@angular/core/rxjs-interop';
import { EMPTY, switchMap, timer } from 'rxjs';
import { extractErrorMessage } from '@core/http/error-message';
import { TRADE_BOT_REALTIME } from '../../../core/integrations/stomp/realtime-client';
import { SignalsApiService } from '../api/signals-api.service';
import { toSignal } from '../models/signal/signal.mapper';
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
  private seq = 0;
  private criteria: SignalSearchCriteria = {};
  private readonly timers = new Set<ReturnType<typeof setTimeout>>();

  readonly rows = signal<readonly Signal[]>([]);
  readonly page = signal({ page: 0, size: SIGNALS_PAGE_SIZE, totalElements: 0 });
  readonly open = signal<readonly Signal[]>([]);
  readonly liveSummary = signal<readonly LiveSummaryRow[]>([]);
  readonly summaryError = signal<string | null>(null);
  readonly newCount = signal(0);
  readonly isLoading = signal(false);
  readonly error = signal<string | null>(null);
  readonly hasLoaded = signal(false);
  private readonly fresh = signal<ReadonlySet<string>>(new Set());

  readonly pendingCount = computed(() => this.open().filter((s) => s.status === 'PENDING_ENTRY').length);
  readonly enteredCount = computed(() => this.open().filter((s) => s.status === 'ENTERED').length);
  readonly fallback = this.realtime.fallback;

  constructor() {
    this.realtime
      .watch<Record<string, unknown>>('/topic/signals')
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe((d) => this.onSignal(toSignal(d)));
    toObservable(this.realtime.fallback)
      .pipe(
        switchMap((on) => (on ? timer(SIGNALS_POLL_MS, SIGNALS_POLL_MS) : EMPTY)),
        takeUntilDestroyed(this.destroyRef),
      )
      .subscribe(() => {
        if (typeof document === 'undefined' || document.visibilityState === 'visible') this.refresh();
      });
    this.destroyRef.onDestroy(() => this.timers.forEach((t) => clearTimeout(t)));
  }

  isNew(id: string): boolean {
    return this.fresh().has(id);
  }

  loadHistory(c: SignalSearchCriteria): void {
    this.criteria = c;
    const seq = ++this.seq;
    this.isLoading.set(true);
    this.error.set(null);
    if (!c.page) this.newCount.set(0);
    this.api.searchSignals(c).subscribe({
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
        this.error.set(extractErrorMessage(e) ?? 'tradeBot.signals.loadFailed');
        this.isLoading.set(false);
        this.hasLoaded.set(true);
      },
    });
  }

  loadOpen(): void {
    this.api.searchSignals({ status: SIGNAL_OPEN.join(','), size: 50 }).subscribe({ next: (p) => this.open.set(p.items), error: () => this.open.set([]) });
  }

  loadSummary(days = 30): void {
    this.summaryError.set(null);
    this.api.getLiveSummary(days).subscribe({ next: (r) => this.liveSummary.set(r), error: (e: unknown) => this.summaryError.set(extractErrorMessage(e) ?? 'tradeBot.signals.summaryFailed') });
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
    this.open.update((list) => {
      const rest = list.filter((x) => x.id !== s.id);
      return isOpen ? [s, ...rest] : rest;
    });
    if ((this.criteria.page ?? 0) === 0 && matchesCriteria(s, this.criteria)) {
      this.rows.update((list) => [s, ...list.filter((x) => x.id !== s.id)].slice(0, this.page().size));
      this.page.update((p) => ({ ...p, totalElements: p.totalElements + 1 }));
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
      this.newCount.update((n) => n + 1);
    }
  }
}
