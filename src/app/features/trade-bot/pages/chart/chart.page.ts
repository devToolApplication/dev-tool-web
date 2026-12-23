import { BreakpointObserver } from '@angular/cdk/layout';
import { ChangeDetectionStrategy, Component, computed, effect, inject, signal, untracked } from '@angular/core';
import { toSignal } from '@angular/core/rxjs-interop';
import { ActivatedRoute, Router } from '@angular/router';
import { map } from 'rxjs';
import { I18nService } from '@core/i18n/i18n.service';
import type { SelectOption } from '@shared/ui/primitives/select/select';
import type { LineOverlay, SubPane, VisibleRange } from '@shared/ui/patterns/price-chart/price-chart.models';
import { formatDateTime } from '@shared/utils/date-time';
import { CHART_TFS, CHART_TF_MS } from '../../models/chart/chart.model';
import type { LayerId, PaneId, TradeOutcome } from '../../models/chart/chart.model';
import { ChartChoicesStore } from '../../stores/chart-choices.store';
import { ChartStore } from '../../stores/chart.store';
import { TradesStore } from '../../stores/trades.store';
import { interpolate } from '../../utils/interpolate';
import { toTradeChartModel } from '../run-report/tabs/trades/trades-tab.vm';
import { outcomeCounts, parseChartUrlState, parseMarkerId, toChartMarkers, toCoinOptions, toLayersQuery, toQueryList, toRunOptions, toSignalMarkers, toWindowVerticals, toZoneBands } from './chart.vm';

@Component({
  selector: 'tb-chart-page',
  standalone: false,
  changeDetection: ChangeDetectionStrategy.OnPush,
  providers: [ChartStore, TradesStore, ChartChoicesStore],
  templateUrl: './chart.page.html',
  styleUrl: './chart.page.css',
})
export class ChartPage {
  protected readonly store = inject(ChartStore);
  protected readonly trades = inject(TradesStore);
  private readonly route = inject(ActivatedRoute);
  private readonly router = inject(Router);
  private readonly i18n = inject(I18nService);
  private readonly choices = inject(ChartChoicesStore);

  protected readonly narrow = toSignal(inject(BreakpointObserver).observe('(max-width: 1279.98px)').pipe(map((s) => s.matches)), { initialValue: false });
  protected readonly layersOpen = signal(false);
  protected readonly coinOptions = computed(() => toCoinOptions(this.choices.symbols()));
  protected readonly runOptions = computed(() => toRunOptions(this.choices.runs()));
  private readonly query = toSignal(this.route.queryParamMap, { initialValue: this.route.snapshot?.queryParamMap });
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
  protected readonly lastPrice = computed(() => this.store.bars().at(-1)?.close.toFixed(2) ?? '');
  protected readonly rangeText = computed(() => {
    const r = this.store.rangeText();
    return r ? interpolate(this.i18n.t('tradeBot.chart.range'), { from: formatDateTime(new Date(r.from).toISOString()), to: formatDateTime(new Date(r.to).toISOString()), count: r.count }) : '';
  });
  protected readonly suggestText = computed(() => {
    const tf = this.store.suggestHigherTf();
    return tf ? interpolate(this.i18n.t('tradeBot.chart.suggestTf'), { tf }) : '';
  });

  constructor() {
    this.choices.load();
    effect(() => {
      const q = this.query();
      if (q) untracked(() => this.apply(q));
    });
  }

  private apply(q: { get(k: string): string | null }): void {
    const s = this.store;
    const url = parseChartUrlState(q);
    const reload = url.instrumentId !== s.instrumentId() || url.tf !== s.tf() || s.bars().length === 0;
    const runChanged = url.runId !== s.runId();
    s.applyUrlState({ runId: url.runId, outcome: url.outcome, layers: url.layers, panes: url.panes });
    s.setInstrument(url.instrumentId, url.tf);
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
    this.nav({ layers: toLayersQuery(next) });
  }

  protected togglePane(id: PaneId): void {
    const next = new Set(this.store.panes());
    if (next.has(id)) next.delete(id);
    else next.add(id);
    this.nav({ panes: toQueryList(next) });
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
