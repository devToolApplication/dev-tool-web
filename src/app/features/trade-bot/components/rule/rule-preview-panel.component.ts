import { DestroyRef, ChangeDetectionStrategy, Component, OnChanges, SimpleChanges, computed, inject, input, output, signal } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { Router } from '@angular/router';
import { I18nService } from '@core/i18n/i18n.service';
import { InstrumentsApiService } from '../../api/instruments-api.service';
import { CHART_TFS } from '../../models/chart/chart.model';
import type { ChartTf } from '../../models/chart/chart.model';
import { RulePreviewStore } from '../../stores/rule-preview.store';
import { TRADE_BOT_ROUTES } from '../../trade-bot.constants';
import type { ChartMarker } from '@shared/ui/patterns/price-chart/price-chart.models';
import type { SelectOption } from '@shared/ui/primitives/select/select';
import { toTradeChartModel } from '../../pages/run-report/tabs/trades/trades-tab.vm';

const DAY = 86_400_000;
const MONTHS = [1, 3, 6, 12];

/** Xem trước rule/setup trên chart: chọn coin, khung, khoảng; chạy; xem số lần khớp từng nhánh. */
@Component({
  selector: 'tb-rule-preview-panel',
  standalone: false,
  changeDetection: ChangeDetectionStrategy.OnPush,
  providers: [RulePreviewStore],
  styles: `
    :host { display: grid; gap: 12px; min-width: 0; grid-template-columns: minmax(0, 1fr); }
    .bar { display: flex; flex-wrap: wrap; align-items: flex-end; gap: 12px; }
    .stats { display: flex; flex-wrap: wrap; gap: 4px 16px; font-size: 0.8125rem; color: var(--app-text-muted); }
    .stats b { color: var(--app-text); font-family: var(--app-font-mono); }
    .tag { padding: 2px 8px; border-radius: 999px; background: var(--app-warn-bg); color: var(--app-warn-text); font-size: 0.75rem; font-weight: 600; }
    .err { margin: 0; padding: 8px 12px; border-radius: 8px; background: var(--app-bad-bg); color: var(--app-bad); font-size: 0.8125rem; }
    .chart { min-width: 0; max-width: 100%; overflow: hidden; border: 1px solid var(--app-border); border-radius: 12px; }
    .chart app-price-chart { display: block; width: 100%; }
  `,
  template: `
    <div class="bar">
      <app-select label="tradeBot.chart.coin" [options]="coins()" [value]="instrumentId()" (valueChange)="pickCoin($event)"></app-select>
      <app-select-button label="tradeBot.chart.tf" [options]="tfOptions" [value]="tf()" [allowEmpty]="false" (valueChange)="pickTf($event)"></app-select-button>
      <app-select label="tradeBot.preview.range" [options]="monthOptions()" [value]="months()" (valueChange)="pickMonths($event)"></app-select>
      <app-button label="tradeBot.preview.run" [loading]="store.isRunning()" (buttonClick)="run()"></app-button>
      @if (store.result()) {
        <app-button variant="secondary" label="tradeBot.preview.openChart" (buttonClick)="openChart()"></app-button>
      }
    </div>

    @if (store.syntaxError(); as s) {
      <p class="err" role="alert">{{ 'tradeBot.setupDetail.editor.syntax' | translateContent }} · {{ 'tradeBot.preview.line' | translateContent }} {{ s.line }}:{{ s.column }} — {{ s.message }}</p>
    }
    @if (store.error(); as e) {
      <p class="err" role="alert">{{ e | translateContent }}</p>
    }

    @if (store.result(); as r) {
      <div class="stats" role="status">
        <span><b>{{ r.matches }}</b> {{ 'tradeBot.preview.matches' | translateContent }}</span>
        <span><b>{{ r.scannedBars }}</b> {{ 'tradeBot.preview.scanned' | translateContent }}</span>
        <span><b>{{ r.durationMs }}</b> ms</span>
        @if (store.isStale()) {
          <span class="tag">{{ 'tradeBot.preview.stale' | translateContent }}</span>
        }
      </div>
      <div class="chart">
        <app-price-chart [bars]="chart().bars" [markers]="markers()" [height]="360" ariaLabel="tradeBot.preview.chartLabel"></app-price-chart>
      </div>
      <tb-rule-branch-list [branches]="r.branches" [visible]="store.visible()" [strongest]="r.strongestFilter" (toggle)="store.toggle($event)"></tb-rule-branch-list>
    } @else if (!store.isRunning() && !store.syntaxError() && !store.error()) {
      <app-empty-state title="tradeBot.preview.empty.title" description="tradeBot.preview.empty.description"></app-empty-state>
    }
  `,
})
export class RulePreviewPanelComponent implements OnChanges {
  protected readonly store = inject(RulePreviewStore);
  private readonly router = inject(Router);
  private readonly destroyRef = inject(DestroyRef);
  private readonly instrumentsApi = inject(InstrumentsApiService);

  /** Văn bản JSON đang sửa (trình sửa) — ưu tiên hơn `ref`. */
  readonly specText = input<string | null>(null);
  /** Mã rule/setup đã lưu khi không có văn bản. */
  readonly ref = input<string | null>(null);
  readonly target = input<'rule' | 'setup'>('rule');
  readonly initialInstrument = input('BTCUSDT');

  protected readonly coins = signal<SelectOption[]>([]);
  protected readonly instrumentId = signal('BTCUSDT');
  protected readonly tf = signal<ChartTf>('H4');
  protected readonly months = signal(3);
  protected readonly tfOptions: SelectOption[] = CHART_TFS.map((t) => ({ label: t, value: t }));
  private readonly i18n = inject(I18nService);
  protected readonly monthOptions = computed<SelectOption[]>(() => {
    this.i18n.language();
    return MONTHS.map((m) => ({ label: this.i18n.t(m === 1 ? 'tradeBot.preview.month' : 'tradeBot.preview.months').replace('{n}', String(m)), value: m }));
  });
  readonly openChartRequested = output<void>();

  protected readonly chart = computed(() => toTradeChartModel(this.store.candles(), null, 'BUY'));
  protected readonly markers = computed<ChartMarker[]>(() => {
    const r = this.store.result();
    if (!r) return [];
    const vis = this.store.visible();
    const out: ChartMarker[] = r.branches
      .filter((b) => vis.has(b.alias))
      .flatMap((b) => (r.points[b.alias] ?? []).map((t) => ({ id: `${b.alias}:${t}`, time: Math.floor(t / 1000), position: 'below', shape: b.depth === 0 ? 'arrowUp' : 'circle', tone: b.depth === 0 ? 'up' : 'muted', text: b.depth === 0 ? b.alias : undefined }) satisfies ChartMarker));
    return out.sort((a, b) => a.time - b.time);
  });

  constructor() {
    this.instrumentsApi.searchInstruments({ size: 100 }).pipe(takeUntilDestroyed(this.destroyRef)).subscribe({ next: (p) => this.coins.set(p.items.map((i) => ({ label: i.symbol, value: i.symbol }))) });
    queueMicrotask(() => this.instrumentId.set(this.initialInstrument()));
  }

  protected pickCoin(v: unknown): void {
    if (typeof v === 'string' && v) this.instrumentId.set(v);
  }

  protected pickTf(v: unknown): void {
    if (typeof v === 'string' && v) this.tf.set(v as ChartTf);
  }

  protected pickMonths(v: unknown): void {
    if (typeof v === 'number') this.months.set(v);
  }

  /** Văn bản đổi sau lần chạy: kết quả cũ được đánh dấu "đã cũ". */
  ngOnChanges(c: SimpleChanges): void {
    if (c['specText'] && !c['specText'].firstChange) this.store.markStale();
  }

  protected range(): { from: number; to: number } {
    const to = Math.floor(Date.now() / DAY) * DAY;
    return { from: to - this.months() * 30 * DAY, to };
  }

  run(): void {
    const base = { instrumentId: this.instrumentId(), tf: this.tf(), ...this.range(), target: this.target() };
    const text = this.specText();
    if (text !== null) this.store.runFromText(text, { ...base, ref: this.ref() });
    else this.store.run({ ...base, ref: this.ref() });
  }

  protected openChart(): void {
    const l = TRADE_BOT_ROUTES.chart({ instrumentId: this.instrumentId(), tf: this.tf(), ...(this.ref() ? { previewRef: this.ref() as string } : {}) });
    void this.router.navigate([l.path], { queryParams: l.queryParams ?? undefined });
  }
}
