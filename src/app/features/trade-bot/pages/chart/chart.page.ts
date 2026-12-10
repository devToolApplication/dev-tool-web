import { BreakpointObserver } from '@angular/cdk/layout';
import { ChangeDetectionStrategy, Component, DestroyRef, computed, inject, signal } from '@angular/core';
import { takeUntilDestroyed, toSignal } from '@angular/core/rxjs-interop';
import { ActivatedRoute, Router } from '@angular/router';
import { map } from 'rxjs';
import { I18nService } from '@core/i18n/i18n.service';
import type { SelectOption } from '@shared/ui/primitives/select/select';
import type { LineOverlay, SubPane, VisibleRange } from '@shared/ui/patterns/price-chart/price-chart.models';
import { formatDateTime } from '@shared/utils/date-time';
import { InstrumentsApiService } from '../../api/instruments-api.service';
import { RunsApiService } from '../../api/runs-api.service';
import { CHART_TFS, CHART_TF_MS } from '../../models/chart/chart.model';
import type { ChartTf, LayerId, PaneId, TradeOutcome } from '../../models/chart/chart.model';
import { ChartStore } from '../../stores/chart.store';
import { TradesStore } from '../../stores/trades.store';
import { interpolate } from '../../utils/interpolate';
import { toTradeChartModel } from '../run-report/tabs/trades/trades-tab.vm';
import { outcomeCounts, parseMarkerId, toChartMarkers, toSignalMarkers, toWindowVerticals, toZoneBands } from './chart.vm';

const DEFAULT_LAYERS: LayerId[] = ['trades', 'windows', 'live'];
const ALL_LAYERS: readonly LayerId[] = ['trades', 'signals', 'zones', 'ma', 'windows', 'live'];
const csv = (s: ReadonlySet<string>): string | null => (s.size ? [...s].sort().join(',') : null);

@Component({
  selector: 'tb-chart-page',
  standalone: false,
  changeDetection: ChangeDetectionStrategy.OnPush,
  providers: [ChartStore, TradesStore],
  templateUrl: './chart.page.html',
  styleUrl: './chart.page.css',
})
export class ChartPage {
  protected readonly store = inject(ChartStore);
  protected readonly trades = inject(TradesStore);
  private readonly route = inject(ActivatedRoute);
  private readonly router = inject(Router);
  private readonly i18n = inject(I18nService);
  private readonly instrumentsApi = inject(InstrumentsApiService);
  private readonly runsApi = inject(RunsApiService);

  protected readonly narrow = toSignal(inject(BreakpointObserver).observe('(max-width: 1279.98px)').pipe(map((s) => s.matches)), { initialValue: false });
  protected readonly layersOpen = signal(false);
  protected readonly coinOptions = signal<SelectOption[]>([]);
  protected readonly runOptions = signal<SelectOption[]>([]);
  protected readonly tfOptions: SelectOption[] = CHART_TFS.map((t) => ({ label: t, value: t }));
  private tradesRun: string | null = null;

  protected readonly counts = computed(() => outcomeCounts(this.store.runOverlays()?.trades ?? []));
  protected readonly chartTitle = computed(() => this.store.instrumentId() ?? '');
  protected readonly tradeChart = computed(() => toTradeChartModel(this.trades.candles(), this.trades.overlays(), this.trades.detail()?.side ?? 'SELL'));

  protected readonly markers = computed(() => {
    const layers = this.store.layers();
    const o = this.store.runOverlays();
    return [...(layers.has('trades') && o ? toChartMarkers(o.trades, this.store.outcome()) : []), ...(layers.has('signals') ? toSignalMarkers(this.store.signals()) : [])];
  });
  protected readonly verticals = computed(() => {
    const o = this.store.runOverlays();
    return this.store.layers().has('windows') && o ? toWindowVerticals(o.windows, { train: this.i18n.t('tradeBot.chart.window.train'), test: this.i18n.t('tradeBot.chart.window.test') }) : [];
  });
  protected readonly bands = computed(() => (this.store.layers().has('zones') ? toZoneBands(this.store.zones()) : []));
  protected readonly overlays = computed<LineOverlay[]>(() => {
    const ind = this.store.indicators();
    return this.store.layers().has('ma') && ind ? [{ id: 'ma', tone: 'ma', label: 'MA', points: ind.ma.map((p) => ({ time: Math.floor(p.t / 1000), value: p.v })) }] : [];
  });
  protected readonly subPanes = computed<SubPane[]>(() => {
    const out: SubPane[] = [];
    const panes = this.store.panes();
    const ind = this.store.indicators();
    if (panes.has('rsi') && ind) out.push({ id: 'rsi', points: ind.rsi.map((p) => ({ time: Math.floor(p.t / 1000), value: p.v })) });
    if (panes.has('volume')) out.push({ id: 'volume', points: this.store.bars().map((b) => ({ time: b.time, value: b.volume ?? 0 })) });
    return out;
  });
  protected readonly rangeText = computed(() => {
    const r = this.store.rangeText();
    return r ? interpolate(this.i18n.t('tradeBot.chart.range'), { from: formatDateTime(new Date(r.from).toISOString()), to: formatDateTime(new Date(r.to).toISOString()), count: r.count }) : '';
  });
  protected readonly suggestText = computed(() => {
    const tf = this.store.suggestHigherTf();
    return tf ? interpolate(this.i18n.t('tradeBot.chart.suggestTf'), { tf }) : '';
  });

  constructor() {
    const destroyRef = inject(DestroyRef);
    this.instrumentsApi.searchInstruments({ size: 100 }).subscribe({ next: (p) => this.coinOptions.set(p.items.map((i) => ({ label: i.symbol, value: i.symbol }))) });
    this.runsApi.searchRuns({ size: 20 }).subscribe({ next: (p) => this.runOptions.set(p.items.map((r) => ({ label: `${r.setupCode} v${r.version} · ${r.runId}`, value: r.runId }))) });
    this.route.queryParamMap.pipe(takeUntilDestroyed(destroyRef)).subscribe((q) => this.apply(q));
    destroyRef.onDestroy(() => this.store.stopLive());
  }

  private apply(q: { get(k: string): string | null }): void {
    const s = this.store;
    const id = q.get('instrumentId') ?? 'BTCUSDT';
    const tf = (CHART_TFS as readonly string[]).includes(q.get('tf') ?? '') ? (q.get('tf') as ChartTf) : 'H1';
    const run = q.get('runId');
    const reload = id !== s.instrumentId() || tf !== s.tf() || s.bars().length === 0;
    const runChanged = run !== s.runId();
    const layerParam = q.get('layers');
    s.applyUrlState({
      runId: run,
      outcome: (['win', 'loss'] as const).find((o) => o === q.get('outcome')) ?? 'all',
      layers: new Set(layerParam === null ? DEFAULT_LAYERS : (layerParam.split(',').filter((l) => (ALL_LAYERS as readonly string[]).includes(l)) as LayerId[])),
      panes: new Set((q.get('panes') ?? '').split(',').filter((p) => p === 'rsi' || p === 'volume') as PaneId[]),
    });
    s.setInstrument(id, tf);
    if (reload) s.loadInitial();
    else if (runChanged) s.loadOverlays();
    if (s.layers().has('live') && !s.liveOn()) s.watchLive();
  }

  private nav(params: Record<string, string | null>): void {
    void this.router.navigate([], { relativeTo: this.route, queryParams: params, queryParamsHandling: 'merge', replaceUrl: true });
  }

  protected setCoin(v: unknown): void {
    if (typeof v === 'string' && v) this.nav({ instrumentId: v });
  }

  protected setTf(v: unknown): void {
    if (typeof v === 'string' && v) this.nav({ tf: v });
  }

  protected setRun(v: unknown): void {
    this.nav({ runId: typeof v === 'string' && v ? v : null });
  }

  protected setOutcome(o: TradeOutcome): void {
    this.nav({ outcome: o === 'all' ? null : o });
  }

  protected toggleLayer(id: LayerId): void {
    const next = new Set(this.store.layers());
    if (next.has(id)) next.delete(id);
    else next.add(id);
    this.nav({ layers: next.size === DEFAULT_LAYERS.length && DEFAULT_LAYERS.every((l) => next.has(l)) ? null : (csv(next) ?? '') });
  }

  protected togglePane(id: PaneId): void {
    const next = new Set(this.store.panes());
    if (next.has(id)) next.delete(id);
    else next.add(id);
    this.nav({ panes: csv(next) });
  }

  protected onRange(r: VisibleRange): void {
    this.store.setVisible(r);
    const first = this.store.bars()[0];
    if (first && r.from <= first.time + (CHART_TF_MS[this.store.tf()] / 1000) * 20) this.store.loadMoreBefore();
  }

  protected useHigherTf(): void {
    const tf = this.store.suggestHigherTf();
    if (tf) this.nav({ tf });
  }

  protected onMarker(id: string): void {
    const key = parseMarkerId(id);
    const run = this.store.runId();
    if (!key || !run) return;
    if (this.tradesRun !== run) {
      this.trades.init(run);
      this.tradesRun = run;
    }
    this.trades.openTrade(key);
  }
}
