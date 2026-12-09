import { DestroyRef, Injectable, computed, inject, signal } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import type { Subscription } from 'rxjs';
import { extractErrorMessage } from '@core/http/error-message';
import type { PriceBar } from '@shared/ui/patterns/price-chart/price-chart.models';
import { TRADE_BOT_REALTIME } from '../../../core/integrations/stomp/realtime-client';
import { TradeChartsApiService } from '../api/trade-charts-api.service';
import type { CandleDto } from '../api/trade-charts-api.service';
import { CHART_CACHE_PAIRS, CHART_INITIAL_BARS, CHART_MAX_BARS, CHART_TF_MS, LIVE_STALE_MS } from '../models/chart/chart.model';
import type { ChartIndicators, ChartTf, LayerId, PaneId, RunChartOverlays, SignalMark, TradeOutcome, ZoneBand } from '../models/chart/chart.model';

interface Entry {
  bars: PriceBar[];
  reachedStart: boolean;
  requested: Set<number>;
}

const HIGHER: Record<ChartTf, ChartTf | null> = { M15: 'H1', H1: 'H4', H4: 'D1', D1: null };
const sec = (ms: number): number => Math.floor(ms / 1000);
const toBar = (c: CandleDto, live = false): PriceBar => ({ time: sec(c.t), open: c.o, high: c.h, low: c.l, close: c.c, volume: c.v, ...(live ? { live: true } : {}) });

/** Màn Chart: tải nến theo đoạn 5000, cache LRU 20 cặp (coin, khung), nến realtime. Không lưu localStorage. */
@Injectable()
export class ChartStore {
  private readonly api = inject(TradeChartsApiService);
  private readonly realtime = inject(TRADE_BOT_REALTIME);
  private readonly destroyRef = inject(DestroyRef);
  private readonly cache = new Map<string, Entry>();
  private liveSub: Subscription | null = null;
  private staleTimer: ReturnType<typeof setTimeout> | null = null;
  private seq = 0;
  private overlaySeq = 0;

  readonly instrumentId = signal<string | null>(null);
  readonly tf = signal<ChartTf>('H1');
  readonly runId = signal<string | null>(null);
  readonly outcome = signal<TradeOutcome>('all');
  readonly layers = signal<ReadonlySet<LayerId>>(new Set<LayerId>(['trades', 'windows', 'live']));
  readonly panes = signal<ReadonlySet<PaneId>>(new Set<PaneId>());
  readonly bars = signal<readonly PriceBar[]>([]);
  readonly reachedStart = signal(false);
  readonly isLoading = signal(false);
  readonly isLoadingMore = signal(false);
  readonly error = signal<string | null>(null);
  readonly isLiveStale = signal(false);
  readonly liveOn = signal(false);
  readonly runOverlays = signal<RunChartOverlays | null>(null);
  readonly indicators = signal<ChartIndicators | null>(null);
  readonly signals = signal<readonly SignalMark[]>([]);
  readonly zones = signal<readonly ZoneBand[]>([]);
  /** Khoảng đang nhìn (giây) do chart báo; dùng để gợi ý đổi khung. */
  readonly visible = signal<{ from: number; to: number } | null>(null);

  readonly rangeText = computed(() => {
    const b = this.bars();
    return b.length ? { from: b[0].time * 1000, to: b[b.length - 1].time * 1000, count: b.length } : null;
  });
  readonly suggestHigherTf = computed<ChartTf | null>(() => {
    const v = this.visible();
    if (!v) return null;
    return (v.to - v.from) * 1000 / CHART_TF_MS[this.tf()] > CHART_MAX_BARS ? HIGHER[this.tf()] : null;
  });

  /** Các cặp đang giữ trong cache, cũ nhất trước (dùng cho test). */
  cachedPairs(): string[] {
    return [...this.cache.keys()];
  }

  private key(id = this.instrumentId(), tf = this.tf()): string {
    return `${id}|${tf}`;
  }

  private entry(): Entry | null {
    const k = this.key();
    const e = this.cache.get(k);
    if (e) {
      this.cache.delete(k);
      this.cache.set(k, e); // LRU: dùng gần nhất thì đưa về cuối
    }
    return e ?? null;
  }

  private put(e: Entry): void {
    const k = this.key();
    this.cache.delete(k);
    this.cache.set(k, e);
    while (this.cache.size > CHART_CACHE_PAIRS) this.cache.delete(this.cache.keys().next().value as string);
  }

  private publish(e: Entry): void {
    this.bars.set([...e.bars]);
    this.reachedStart.set(e.reachedStart);
  }

  setInstrument(id: string, tf?: ChartTf): void {
    const changed = id !== this.instrumentId();
    this.instrumentId.set(id);
    if (tf) this.tf.set(tf);
    if (changed) this.stopLive();
  }

  setTf(tf: ChartTf): void {
    this.tf.set(tf);
  }

  loadInitial(): void {
    const id = this.instrumentId();
    if (!id) return;
    const cached = this.entry();
    if (cached) {
      this.publish(cached);
      this.loadOverlays();
      return;
    }
    const seq = ++this.seq;
    const step = CHART_TF_MS[this.tf()];
    const to = Math.floor(Date.now() / step) * step;
    const from = to - CHART_INITIAL_BARS * step;
    this.isLoading.set(true);
    this.error.set(null);
    this.bars.set([]);
    this.reachedStart.set(false);
    this.api.getCandles({ instrumentId: id, tf: this.tf(), from, to }).subscribe({
      next: (c) => {
        if (seq !== this.seq) return;
        const e: Entry = { bars: c.map((x) => toBar(x)), reachedStart: c.length === 0, requested: new Set([from]) };
        this.put(e);
        this.publish(e);
        this.isLoading.set(false);
        this.loadOverlays();
      },
      error: (err: unknown) => {
        if (seq !== this.seq) return;
        this.error.set(extractErrorMessage(err) ?? 'tradeBot.chart.loadFailed');
        this.isLoading.set(false);
      },
    });
  }

  /** Tải đoạn kế trước; bỏ qua nếu đoạn đã yêu cầu, đang tải hoặc đã tới đầu dữ liệu. */
  loadMoreBefore(): void {
    const id = this.instrumentId();
    const e = this.entry();
    if (!id || !e || e.reachedStart || this.isLoadingMore() || e.bars.length === 0) return;
    const step = CHART_TF_MS[this.tf()];
    const earliest = e.bars[0].time * 1000;
    if (e.requested.has(earliest)) return;
    e.requested.add(earliest);
    const seq = this.seq;
    this.isLoadingMore.set(true);
    this.api.getCandles({ instrumentId: id, tf: this.tf(), from: earliest - CHART_MAX_BARS * step, to: earliest - step }).subscribe({
      next: (c) => {
        this.isLoadingMore.set(false);
        if (seq !== this.seq) return;
        if (c.length === 0) e.reachedStart = true;
        else e.bars = [...c.map((x) => toBar(x)), ...e.bars];
        this.publish(e);
      },
      error: (err: unknown) => {
        this.isLoadingMore.set(false);
        e.requested.delete(earliest);
        this.error.set(extractErrorMessage(err) ?? 'tradeBot.chart.loadFailed');
      },
    });
  }

  loadOverlays(): void {
    const id = this.instrumentId();
    if (!id) return;
    const seq = ++this.overlaySeq;
    const run = this.runId();
    if (run) this.api.getRunOverlays(run, id).subscribe({ next: (o) => seq === this.overlaySeq && this.runOverlays.set(o), error: () => seq === this.overlaySeq && this.runOverlays.set(null) });
    else this.runOverlays.set(null);
    const r = this.rangeText();
    if (!r) return;
    if (this.layers().has('signals') || this.layers().has('zones')) {
      this.api.getSignalsOverlay({ instrumentId: id, from: r.from, to: r.to }).subscribe({ next: (o) => seq === this.overlaySeq && (this.signals.set(o.signals), this.zones.set(o.zones)), error: () => undefined });
    }
    if (this.layers().has('ma') || this.panes().has('rsi')) {
      this.api.getIndicators({ instrumentId: id, tf: this.tf(), from: r.from, to: r.to }).subscribe({ next: (o) => seq === this.overlaySeq && this.indicators.set(o), error: () => undefined });
    }
  }

  toggleLayer(id: LayerId): void {
    const next = new Set(this.layers());
    if (next.has(id)) next.delete(id);
    else next.add(id);
    this.layers.set(next);
    if (id !== 'live') this.loadOverlays();
    else if (next.has('live')) this.watchLive();
    else this.stopLive();
  }

  togglePane(id: PaneId): void {
    const next = new Set(this.panes());
    if (next.has(id)) next.delete(id);
    else next.add(id);
    this.panes.set(next);
    if (id === 'rsi') this.loadOverlays();
  }

  setOutcome(o: TradeOutcome): void {
    this.outcome.set(o);
  }

  setVisible(r: { from: number; to: number }): void {
    this.visible.set(r);
  }

  /** Đăng ký nến realtime của coin hiện tại; đổi coin hoặc rời trang thì huỷ. */
  watchLive(): void {
    const id = this.instrumentId();
    this.stopLive();
    if (!id || !this.layers().has('live')) return;
    this.liveOn.set(true);
    this.armStale();
    this.liveSub = this.realtime
      .watch<CandleDto>(`/topic/candles.live.${id}`)
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe((c) => this.applyLive(c));
  }

  stopLive(): void {
    this.liveSub?.unsubscribe();
    this.liveSub = null;
    if (this.staleTimer) clearTimeout(this.staleTimer);
    this.staleTimer = null;
    this.liveOn.set(false);
    this.isLiveStale.set(false);
  }

  private armStale(): void {
    if (this.staleTimer) clearTimeout(this.staleTimer);
    this.isLiveStale.set(false);
    this.staleTimer = setTimeout(() => this.isLiveStale.set(true), LIVE_STALE_MS);
  }

  private applyLive(c: CandleDto): void {
    this.armStale();
    const e = this.entry();
    if (!e || e.bars.length === 0) return;
    const stepMs = CHART_TF_MS[this.tf()];
    const bar = { ...toBar(c, true), time: sec(Math.floor(c.t / stepMs) * stepMs) };
    const last = e.bars[e.bars.length - 1];
    if (bar.time === last.time) e.bars = [...e.bars.slice(0, -1), bar];
    else if (bar.time > last.time) e.bars = [...e.bars.slice(0, -1), { ...last, live: false }, bar];
    else return;
    this.publish(e);
  }
}
