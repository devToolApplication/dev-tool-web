import { ChangeDetectionStrategy, Component, computed, inject, input, output } from '@angular/core';
import { I18nService } from '@core/i18n/i18n.service';
import type { KeyValueItem } from '@shared/ui/data-display/key-value-list/key-value-list.component';
import { formatR } from '@shared/utils/number-format';
import { TRADE_TIMEFRAMES } from '../../stores/trades.store';
import type { TradeTimeframe } from '../../stores/trades.store';
import { ThreadsStore } from '../../stores/threads.store';
import type { TradeDetail, TradeGroup } from '../../models/run/run.model';
import type { TradeChartModel } from '../../pages/run-report/tabs/trades/trades-tab.vm';
import { priceText } from '../../utils/price-text';

/** Ngăn chi tiết lệnh: chart, thông số, nhóm review, luồng thảo luận gắn lệnh. ←/→ chuyển lệnh, Esc đóng. */
@Component({
  selector: 'tb-trade-detail-drawer',
  standalone: false,
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: { '(document:keydown)': 'onKey($event)' },
  styleUrl: './trade-detail-drawer.component.css',
  template: `
    <app-drawer
      [open]="open()"
      [title]="title()"
      size="wide"
      [loading]="loading()"
      [error]="error()"
      (openChange)="!$event && closed.emit()"
      (retry)="retry.emit()"
    >
      @if (trade(); as t) {
        <div class="body">
          <div class="tfs" role="group" [attr.aria-label]="'tradeBot.trades.timeframe' | translateContent">
            @for (f of timeframes; track f) {
              <app-button [label]="f" [variant]="f === tf() ? 'primary' : 'secondary'" size="sm" [pressed]="f === tf()" (buttonClick)="tfChange.emit(f)"></app-button>
            }
            <span class="hint">{{ 'tradeBot.trades.keysHint' | translateContent }}</span>
          </div>

          <tb-trade-chart [model]="chart()" [loading]="chartLoading()" [error]="chartError()" (retry)="retryChart.emit()"></tb-trade-chart>

          <div class="kv">
            <app-key-value-list [items]="entryItems()" layout="one-column"></app-key-value-list>
            <app-key-value-list [items]="resultItems()" layout="one-column"></app-key-value-list>
          </div>

          @if (t.groups.length > 0) {
            <section class="groups" [attr.aria-label]="'tradeBot.trades.groups' | translateContent">
              <h3 class="sec">{{ 'tradeBot.trades.groups' | translateContent }}</h3>
              <div class="chips">
                @for (g of t.groups; track g.dimension + g.bucket) {
                  <app-chip [label]="g.label" [count]="g.count" [interactive]="true" (chipClick)="groupClick.emit(g)"></app-chip>
                }
              </div>
            </section>
          }

          @if (threads(); as list) {
            @if (list.length > 0) {
              <section class="threads">
                <h3 class="sec">{{ 'tradeBot.trades.threads' | translateContent }}</h3>
                @for (th of list; track th.id) {
                  <tb-thread-card [thread]="th" [selected]="false" [canOperate]="false" (reply)="replied.emit({ id: th.id, body: $event })"></tb-thread-card>
                }
              </section>
            }
          }
        </div>
      }
      <div drawer-footer class="foot">
        <app-button variant="ghost" icon="pi pi-arrow-left" [iconOnly]="true" label="tradeBot.trades.prev" ariaLabel="tradeBot.trades.prev" tooltip="tradeBot.trades.prev" [disabled]="!hasPrev()" (buttonClick)="prev.emit()"></app-button>
        <app-button variant="ghost" icon="pi pi-arrow-right" [iconOnly]="true" label="tradeBot.trades.next" ariaLabel="tradeBot.trades.next" tooltip="tradeBot.trades.next" [disabled]="!hasNext()" (buttonClick)="next.emit()"></app-button>
        <span class="grow"></span>
        <app-button variant="secondary" icon="pi pi-chart-line" label="tradeBot.runReport.openChart" [disabled]="!trade()" (buttonClick)="openChart.emit()"></app-button>
        <app-button variant="secondary" icon="pi pi-comment" label="tradeBot.trades.comment" [disabled]="!trade()" (buttonClick)="comment.emit()"></app-button>
      </div>
    </app-drawer>
  `,
})
export class TradeDetailDrawerComponent {
  private readonly i18n = inject(I18nService);
  private readonly threadsStore = inject(ThreadsStore, { optional: true });

  readonly open = input(false);
  readonly trade = input<TradeDetail | null>(null);
  readonly loading = input(false);
  readonly error = input<string | null>(null);
  readonly tf = input<TradeTimeframe>('H1');
  readonly chart = input.required<TradeChartModel>();
  readonly chartLoading = input(false);
  readonly chartError = input<string | null>(null);
  readonly hasPrev = input(false);
  readonly hasNext = input(false);

  readonly closed = output<void>();
  readonly retry = output<void>();
  readonly retryChart = output<void>();
  readonly tfChange = output<TradeTimeframe>();
  readonly prev = output<void>();
  readonly next = output<void>();
  readonly groupClick = output<TradeGroup>();
  readonly comment = output<void>();
  readonly openChart = output<void>();
  readonly replied = output<{ id: string; body: string }>();

  protected readonly timeframes = TRADE_TIMEFRAMES;
  protected readonly title = computed(() => {
    const t = this.trade();
    return t ? `${t.instrumentId} · #${t.tradeNo}` : 'tradeBot.trades.detail';
  });
  protected readonly threads = computed(() => {
    const t = this.trade();
    const s = this.threadsStore;
    if (!t || !s) return [];
    return s.threads().filter((x) => x.anchor.type === 'TRADE' && x.anchor.ref['instrumentId'] === t.instrumentId && Number(x.anchor.ref['tradeNo']) === t.tradeNo);
  });
  protected readonly entryItems = computed<KeyValueItem[]>(() => {
    const t = this.trade();
    if (!t) return [];
    const l = (k: string): string => this.i18n.t(k);
    return [
      { label: l('tradeBot.trades.col.side'), value: t.side, type: 'badge', variant: t.side === 'BUY' ? 'success' : 'danger' },
      { label: l('tradeBot.trades.col.entry'), value: t.entryAt, type: 'datetime' },
      { label: l('tradeBot.trades.col.entryPrice'), value: priceText(t.entryPrice) },
      { label: 'SL', value: priceText(t.sl) },
      { label: 'TP', value: t.tp === null ? '—' : priceText(t.tp) },
    ];
  });
  protected readonly resultItems = computed<KeyValueItem[]>(() => {
    const t = this.trade();
    if (!t) return [];
    const l = (k: string): string => this.i18n.t(k);
    return [
      { label: l('tradeBot.trades.col.r'), value: formatR(t.r) },
      { label: l('tradeBot.trades.col.exitPrice'), value: priceText(t.exitPrice) },
      { label: l('tradeBot.runReport.col.reason'), value: t.exitReason },
      { label: 'MFE / MAE', value: `${formatR(t.mfeR)} / ${formatR(t.maeR)}` },
      { label: l('tradeBot.trades.col.bars'), value: t.barsHeld },
    ];
  });

  protected onKey(e: KeyboardEvent): void {
    if (!this.open() || e.altKey || e.ctrlKey || e.metaKey) return;
    const el = e.target;
    if (el instanceof HTMLElement && (el.isContentEditable || /^(INPUT|TEXTAREA|SELECT)$/.test(el.tagName))) return;
    if (e.key === 'ArrowRight' && this.hasNext()) {
      e.preventDefault();
      this.next.emit();
    } else if (e.key === 'ArrowLeft' && this.hasPrev()) {
      e.preventDefault();
      this.prev.emit();
    }
  }
}
