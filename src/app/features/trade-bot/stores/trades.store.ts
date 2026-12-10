import { DestroyRef, Injectable, computed, inject, signal } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { extractErrorMessage } from '@core/http/error-message';
import type { Page } from '@core/http/base-response.model';
import { RunsApiService } from '../api/runs-api.service';
import { TradeChartsApiService } from '../api/trade-charts-api.service';
import type { CandleDto, TradeOverlays } from '../api/trade-charts-api.service';
import type { Trade, TradeDetail, TradeSearchCriteria } from '../models/run/run.model';

export const TRADES_PAGE_SIZE = 50;
export type TradeTimeframe = 'M15' | 'H1' | 'H4' | 'D1';
export const TRADE_TIMEFRAMES: readonly TradeTimeframe[] = ['M15', 'H1', 'H4', 'D1'];
export const TF_MS: Readonly<Record<TradeTimeframe, number>> = { M15: 900_000, H1: 3_600_000, H4: 14_400_000, D1: 86_400_000 };
/** Số nến hiển thị trước tín hiệu và sau lúc thoát lệnh (theo plan P4). */
export const BARS_BEFORE = 100;
export const BARS_AFTER = 30;
export interface TradeKey {
  readonly instrumentId: string;
  readonly tradeNo: number;
}
export const tradeKeyOf = (t: TradeKey): string => `${t.instrumentId}:${t.tradeNo}`;
export const parseTradeKey = (v: string | null | undefined): TradeKey | null => {
  const m = /^(.+):(\d+)$/.exec(v ?? '');
  return m ? { instrumentId: m[1], tradeNo: Number(m[2]) } : null;
};
type FilterKey = keyof Omit<TradeSearchCriteria, 'page' | 'size'>;

/** Tab Lệnh: bảng lệnh phân trang theo bộ lọc, ngăn chi tiết với chart nến, chuyển lệnh trước/sau. */
@Injectable()
export class TradesStore {
  private readonly runsApi = inject(RunsApiService);
  private readonly destroyRef = inject(DestroyRef);
  private readonly chartsApi = inject(TradeChartsApiService);

  private runId = '';
  private listSeq = 0;
  private detailSeq = 0;
  private candleSeq = 0;

  readonly filters = signal<Omit<TradeSearchCriteria, 'page' | 'size'>>({});
  readonly page = signal(0);
  readonly result = signal<Page<Trade> | null>(null);
  readonly isLoading = signal(false);
  readonly error = signal<string | null>(null);

  readonly openKey = signal<TradeKey | null>(null);
  readonly detail = signal<TradeDetail | null>(null);
  readonly overlays = signal<TradeOverlays | null>(null);
  readonly detailLoading = signal(false);
  readonly detailError = signal<string | null>(null);
  readonly tf = signal<TradeTimeframe>('H1');
  readonly centerTime = signal<number | null>(null);
  readonly candles = signal<readonly CandleDto[]>([]);
  readonly candlesLoading = signal(false);
  readonly candlesError = signal<string | null>(null);

  readonly items = computed(() => this.result()?.items ?? []);
  readonly total = computed(() => this.result()?.totalElements ?? 0);
  readonly totalPages = computed(() => this.result()?.totalPages ?? 0);
  /** Các bộ lọc đang bật, để vẽ chip. */
  readonly activeFilters = computed(() => Object.entries(this.filters()).filter(([, v]) => v !== null && v !== undefined && v !== '') as [FilterKey, string | number][]);

  /** Khởi tạo cho một run; `filters` và `open` thường đến từ query URL. */
  init(runId: string, filters: Omit<TradeSearchCriteria, 'page' | 'size'> = {}, open: TradeKey | null = null): void {
    this.runId = runId;
    this.filters.set(filters);
    this.page.set(0);
    this.closeTrade();
    this.fetchPage(0, open ? () => this.openTrade(open) : undefined);
  }

  setFilters(f: Omit<TradeSearchCriteria, 'page' | 'size'>): void {
    this.filters.set(f);
    this.fetchPage(0);
  }

  removeFilter(key: FilterKey): void {
    const { [key]: _drop, ...rest } = this.filters();
    void _drop;
    this.setFilters(rest);
  }

  clearFilters(): void {
    this.setFilters({});
  }

  setPage(p: number): void {
    this.fetchPage(p);
  }

  reload(): void {
    this.fetchPage(this.page());
  }

  openTrade(key: TradeKey): void {
    const seq = ++this.detailSeq;
    this.openKey.set(key);
    this.detail.set(null);
    this.overlays.set(null);
    this.detailError.set(null);
    this.detailLoading.set(true);
    this.candles.set([]);
    let pending = 2;
    const done = (): void => {
      if (seq !== this.detailSeq || --pending > 0) return;
      this.detailLoading.set(false);
      const o = this.overlays();
      if (!o) return;
      this.centerTime.set(o.entryTime);
      this.loadCandles();
    };
    const fail = (e: unknown): void => {
      if (seq !== this.detailSeq) return;
      this.detailError.set(extractErrorMessage(e) ?? 'tradeBot.trades.detailError');
      this.detailLoading.set(false);
      pending = 99;
    };
    this.runsApi.getTrade(this.runId, key.instrumentId, key.tradeNo).pipe(takeUntilDestroyed(this.destroyRef)).subscribe({
      next: (d) => {
        if (seq !== this.detailSeq) return;
        this.detail.set(d);
        done();
      },
      error: fail,
    });
    this.chartsApi.getTradeOverlays(this.runId, key.instrumentId, key.tradeNo).pipe(takeUntilDestroyed(this.destroyRef)).subscribe({
      next: (o) => {
        if (seq !== this.detailSeq) return;
        this.overlays.set(o);
        done();
      },
      error: fail,
    });
  }

  closeTrade(): void {
    this.detailSeq++;
    this.candleSeq++;
    this.openKey.set(null);
    this.detail.set(null);
    this.overlays.set(null);
    this.candles.set([]);
    this.detailError.set(null);
    this.detailLoading.set(false);
  }

  /** Đổi khung giờ nhưng giữ nguyên thời điểm trung tâm (không nhảy về đầu lệnh). */
  setTimeframe(tf: TradeTimeframe): void {
    if (tf === this.tf()) return;
    this.tf.set(tf);
    this.loadCandles();
  }

  nextTrade(): void {
    this.step(1);
  }

  prevTrade(): void {
    this.step(-1);
  }

  /** Vị trí lệnh đang mở trong trang hiện tại; -1 nếu không có. */
  private indexInPage(): number {
    const k = this.openKey();
    return k ? this.items().findIndex((t) => t.instrumentId === k.instrumentId && t.tradeNo === k.tradeNo) : -1;
  }

  private step(dir: 1 | -1): void {
    const i = this.indexInPage();
    if (i < 0) return;
    const j = i + dir;
    const list = this.items();
    if (j >= 0 && j < list.length) {
      this.openTrade(list[j]);
      return;
    }
    const nextPage = this.page() + dir;
    if (nextPage < 0 || nextPage >= this.totalPages()) return;
    this.fetchPage(nextPage, () => {
      const l = this.items();
      const t = dir === 1 ? l[0] : l[l.length - 1];
      if (t) this.openTrade(t);
    });
  }

  private fetchPage(p: number, after?: () => void): void {
    const seq = ++this.listSeq;
    this.isLoading.set(true);
    this.error.set(null);
    this.runsApi.searchTrades(this.runId, { ...this.filters(), page: p, size: TRADES_PAGE_SIZE }).pipe(takeUntilDestroyed(this.destroyRef)).subscribe({
      next: (r) => {
        if (seq !== this.listSeq) return;
        this.result.set(r);
        this.page.set(r.page ?? p);
        this.isLoading.set(false);
        after?.();
      },
      error: (e: unknown) => {
        if (seq !== this.listSeq) return;
        this.error.set(extractErrorMessage(e) ?? 'tradeBot.trades.error');
        this.isLoading.set(false);
      },
    });
  }

  private loadCandles(): void {
    const k = this.openKey();
    const o = this.overlays();
    const center = this.centerTime();
    if (!k || !o || center === null) return;
    const step = TF_MS[this.tf()];
    const seq = ++this.candleSeq;
    this.candlesLoading.set(true);
    this.candlesError.set(null);
    this.chartsApi.getCandles({ instrumentId: k.instrumentId, tf: this.tf(), from: center - BARS_BEFORE * step, to: Math.max(o.exitTime, center) + BARS_AFTER * step }).pipe(takeUntilDestroyed(this.destroyRef)).subscribe({
      next: (c) => {
        if (seq !== this.candleSeq) return;
        this.candles.set(c);
        this.candlesLoading.set(false);
      },
      error: (e: unknown) => {
        if (seq !== this.candleSeq) return;
        this.candlesError.set(extractErrorMessage(e) ?? 'tradeBot.trades.candlesError');
        this.candlesLoading.set(false);
      },
    });
  }
}
