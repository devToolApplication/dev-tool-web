import { DestroyRef, Injectable, OnDestroy, computed, inject, signal } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import type { Subscription } from 'rxjs';
import { ToastService } from '@core/notifications/toast.service';
import { extractErrorCode, extractErrorMessage } from '@core/http/error-message';
import type { PriceBar } from '@shared/ui/patterns/price-chart/price-chart.models';
import { TRADE_BOT_REALTIME } from '../../../core/integrations/stomp/realtime-client';
import { TradeChartsApiService } from '../api/trade-charts-api.service';
import type { CandleDto } from '../api/trade-charts-api.service';
import { supportsLiveStream } from '../models/instrument/instrument.model';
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
export class ChartStore implements OnDestroy {
  private readonly api = inject(TradeChartsApiService);
  private readonly toast = inject(ToastService);
  private readonly realtime = inject(TRADE_BOT_REALTIME);
  private readonly destroyRef = inject(DestroyRef);
  private readonly cache = new Map<string, Entry>();
  private liveSub: Subscription | null = null;
  private staleTimer: ReturnType<typeof setTimeout> | null = null;
  private seq = 0;
  private overlaySeq = 0;

  private readonly _instrumentId = signal<string | null>(null);
  readonly instrumentId = this._instrumentId.asReadonly();
  private readonly _tf = signal<ChartTf>('H1');
  readonly tf = this._tf.asReadonly();
  private readonly _runId = signal<string | null>(null);
  readonly runId = this._runId.asReadonly();
  private readonly _outcome = signal<TradeOutcome>('all');
  readonly outcome = this._outcome.asReadonly();
  private readonly _layers = signal<ReadonlySet<LayerId>>(new Set<LayerId>(['trades', 'windows', 'live']));
  readonly layers = this._layers.asReadonly();
  private readonly _panes = signal<ReadonlySet<PaneId>>(new Set<PaneId>());
  readonly panes = this._panes.asReadonly();
  private readonly _bars = signal<readonly PriceBar[]>([]);
  readonly bars = this._bars.asReadonly();
  private readonly _reachedStart = signal(false);
  readonly reachedStart = this._reachedStart.asReadonly();
  private readonly _isLoading = signal(false);
  readonly isLoading = this._isLoading.asReadonly();
  private readonly _isLoadingMore = signal(false);
  readonly isLoadingMore = this._isLoadingMore.asReadonly();
  private readonly _error = signal<string | null>(null);
  readonly error = this._error.asReadonly();
  private readonly _isLiveStale = signal(false);
  readonly isLiveStale = this._isLiveStale.asReadonly();
  private readonly _liveOn = signal(false);
  readonly liveOn = this._liveOn.asReadonly();
  private readonly _runOverlays = signal<RunChartOverlays | null>(null);
  readonly runOverlays = this._runOverlays.asReadonly();
  private readonly _indicators = signal<ChartIndicators | null>(null);
  readonly indicators = this._indicators.asReadonly();
  private readonly _signals = signal<readonly SignalMark[]>([]);
  readonly signals = this._signals.asReadonly();
  private readonly _zones = signal<readonly ZoneBand[]>([]);
  readonly zones = this._zones.asReadonly();
  /** Khoảng đang nhìn (giây) do chart báo; dùng để gợi ý đổi khung. */
  private readonly _visible = signal<{ from: number; to: number } | null>(null);
  readonly visible = this._visible.asReadonly();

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
    this._bars.set([...e.bars]);
    this._reachedStart.set(e.reachedStart);
  }

  setInstrument(id: string, tf?: ChartTf): void {
    const changed = id !== this.instrumentId();
    this._instrumentId.set(id);
    if (tf) this._tf.set(tf);
    if (changed) this.stopLive();
  }

  setTf(tf: ChartTf): void {
    this._tf.set(tf);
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
    this._isLoading.set(true);
    this._error.set(null);
    this._bars.set([]);
    this._reachedStart.set(false);
    this.api.getCandles({ instrumentId: id, tf: this.tf(), from, to }).subscribe({
      next: (c) => {
        if (seq !== this.seq) return;
        const e: Entry = { bars: c.map((x) => toBar(x)), reachedStart: c.length === 0, requested: new Set([from]) };
        this.put(e);
        this.publish(e);
        this._isLoading.set(false);
        this.loadOverlays();
      },
      error: (err: unknown) => {
        if (seq !== this.seq) return;
        this._error.set(extractErrorCode(err) === 'INSTRUMENT_NOT_FOUND' ? 'tradeBot.chart.noInstrument' : (extractErrorMessage(err) ?? 'tradeBot.chart.loadFailed'));
        this._isLoading.set(false);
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
    this._isLoadingMore.set(true);
    this.api.getCandles({ instrumentId: id, tf: this.tf(), from: earliest - CHART_MAX_BARS * step, to: earliest - step }).subscribe({
      next: (c) => {
        this._isLoadingMore.set(false);
        if (seq !== this.seq) return;
        if (c.length === 0) e.reachedStart = true;
        else e.bars = [...c.map((x) => toBar(x)), ...e.bars];
        this.publish(e);
      },
      error: (err: unknown) => {
        this._isLoadingMore.set(false);
        e.requested.delete(earliest);
        this.toast.error(extractErrorMessage(err) ?? 'tradeBot.chart.loadFailed');
      },
    });
  }

  loadOverlays(): void {
    const id = this.instrumentId();
    if (!id) return;
    const seq = ++this.overlaySeq;
    const r = this.rangeText();
    const run = this.runId();
    if (run && r) this.api.getRunOverlays(run, id, r.from, r.to).subscribe({ next: (o) => seq === this.overlaySeq && this._runOverlays.set(o), error: () => seq === this.overlaySeq && this._runOverlays.set(null) });
    else this._runOverlays.set(null);
    if (!r) return;
    if (this.layers().has('signals') || this.layers().has('zones')) {
      this.api.getSignalsOverlay({ instrumentId: id, from: r.from, to: r.to }).subscribe({ next: (o) => seq === this.overlaySeq && (this._signals.set(o.signals), this._zones.set(o.zones)), error: () => undefined });
    }
    if (this.layers().has('ma') || this.panes().has('rsi')) {
      this.api.getIndicators({ instrumentId: id, tf: this.tf(), from: r.from, to: r.to }).subscribe({ next: (o) => seq === this.overlaySeq && this._indicators.set(o), error: () => undefined });
    }
  }

  toggleLayer(id: LayerId): void {
    const next = new Set(this.layers());
    if (next.has(id)) next.delete(id);
    else next.add(id);
    this._layers.set(next);
    if (id !== 'live') this.loadOverlays();
    else if (next.has('live')) this.watchLive();
    else this.stopLive();
  }

  togglePane(id: PaneId): void {
    const next = new Set(this.panes());
    if (next.has(id)) next.delete(id);
    else next.add(id);
    this._panes.set(next);
    if (id === 'rsi') this.loadOverlays();
  }

  /** Áp trạng thái từ query param (runId, outcome, layer, pane) trong một lần gọi. */
  applyUrlState(s: { runId: string | null; outcome: TradeOutcome; layers: ReadonlySet<LayerId>; panes: ReadonlySet<PaneId> }): void {
    this._runId.set(s.runId);
    this._outcome.set(s.outcome);
    this._layers.set(s.layers);
    this._panes.set(s.panes);
  }

  setOutcome(o: TradeOutcome): void {
    this._outcome.set(o);
  }

  setVisible(r: { from: number; to: number }): void {
    this._visible.set(r);
  }

  /** Đăng ký nến realtime của coin hiện tại; đổi coin hoặc rời trang thì huỷ. */
  watchLive(): void {
    const id = this.instrumentId();
    this.stopLive();
    if (!id || !this.layers().has('live') || !supportsLiveStream(id)) return;
    this._liveOn.set(true);
    this.armStale();
    this.liveSub = this.realtime
      .watch<CandleDto>(`/topic/candles.live.${id}`)
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe((c) => this.applyLive(c));
  }

  ngOnDestroy(): void {
    this.stopLive();
  }

  stopLive(): void {
    this.liveSub?.unsubscribe();
    this.liveSub = null;
    if (this.staleTimer) clearTimeout(this.staleTimer);
    this.staleTimer = null;
    this._liveOn.set(false);
    this._isLiveStale.set(false);
  }

  private armStale(): void {
    if (this.staleTimer) clearTimeout(this.staleTimer);
    this._isLiveStale.set(false);
    this.staleTimer = setTimeout(() => this._isLiveStale.set(true), LIVE_STALE_MS);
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
