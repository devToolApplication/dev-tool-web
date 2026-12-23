import { ChangeDetectionStrategy, Component, OnInit, computed, inject, input, output } from '@angular/core';
import type { TablePage } from '@shared/ui/patterns/table/table-config.model';
import type { Anchor } from '../../../../models/thread/thread.model';
import type { Trade, TradeGroup, TradeSearchCriteria } from '../../../../models/run/run.model';
import { TradesStore, parseTradeKey, tradeKeyOf } from '../../../../stores/trades.store';
import type { TradeKey } from '../../../../stores/trades.store';
import { buildTradesTableConfig, filtersFromQuery, toTradeChartModel, tradeRowKey } from './trades-tab.vm';

type Filters = Omit<TradeSearchCriteria, 'page' | 'size'>;

/** Tab Lệnh của báo cáo run: bảng lọc được, chip bộ lọc, ngăn chi tiết lệnh. */
@Component({
  selector: 'tb-trades-tab',
  standalone: false,
  changeDetection: ChangeDetectionStrategy.OnPush,
  providers: [TradesStore],
  styleUrl: './trades-tab.component.css',
  template: `
    <div class="bar">
      <div class="chips" role="group" [attr.aria-label]="'tradeBot.trades.filters' | translateContent">
        @for (f of store.activeFilters(); track f[0]) {
          <app-chip [label]="chipLabel(f[0], f[1])" [removable]="true" (remove)="removeFilter(f[0])"></app-chip>
        }
        @if (store.activeFilters().length > 0) {
          <app-button variant="ghost" size="sm" label="tradeBot.trades.clearFilters" (buttonClick)="clearFilters()"></app-button>
        }
      </div>
      <span class="count" aria-live="polite">{{ store.total() }}@if (totalTrades() !== null) { / {{ totalTrades() }}} {{ 'tradeBot.trades.unit' | translateContent }}</span>
    </div>

    <app-table
      [config]="config"
      [rows]="store.items()"
      [loading]="store.isLoading() && store.items().length === 0"
      [error]="store.error()"
      [page]="tablePage()"
      [clickableRows]="true"
      [activeRowKey]="activeKey()"
      (rowClick)="open($event)"
      (pageChange)="store.setPage($event.page)"
      (retry)="store.reload()"
    ></app-table>

    <tb-trade-detail-drawer
      [open]="store.openKey() !== null"
      [trade]="store.detail()"
      [loading]="store.detailLoading()"
      [error]="store.detailError()"
      [tf]="store.tf()"
      [chart]="chart()"
      [chartLoading]="store.candlesLoading()"
      [chartError]="store.candlesError()"
      [hasPrev]="hasPrev()"
      [hasNext]="hasNext()"
      (closed)="close()"
      (retry)="retryDetail()"
      (retryChart)="store.setTimeframe(store.tf())"
      (tfChange)="store.setTimeframe($event)"
      (prev)="step(-1)"
      (next)="step(1)"
      (groupClick)="filterByGroup($event)"
      (comment)="commentTrade()"
      (openChart)="openChart.emit(store.openKey()?.instrumentId ?? '')"
    ></tb-trade-detail-drawer>
  `,
})
export class TradesTabComponent implements OnInit {
  protected readonly store = inject(TradesStore);

  readonly runId = input.required<string>();
  /** Đọc query hiện tại của trang (bộ lọc + `trade`). */
  readonly query = input.required<(k: string) => string | null>();
  readonly totalTrades = input<number | null>(null);

  /** Query mới cần ghi lên URL (null = bỏ khoá). */
  readonly queryChange = output<Record<string, string | null>>();
  readonly comment = output<Anchor>();
  readonly openChart = output<string>();
  readonly viewGroup = output<{ dimension: string; bucket: string }>();

  protected readonly config = buildTradesTableConfig();
  protected readonly tablePage = computed<TablePage>(() => ({ page: this.store.page(), size: 50, totalElements: this.store.total() }));
  protected readonly activeKey = computed(() => (this.store.openKey() ? tradeKeyOf(this.store.openKey() as TradeKey) : null));
  protected readonly chart = computed(() => toTradeChartModel(this.store.candles(), this.store.overlays(), this.store.detail()?.side ?? 'SELL'));
  protected readonly hasPrev = computed(() => this.position() > 0 || (this.position() === 0 && this.store.page() > 0));
  protected readonly hasNext = computed(() => {
    const i = this.position();
    return i >= 0 && (i < this.store.items().length - 1 || this.store.page() < this.store.totalPages() - 1);
  });

  private started = false;

  ngOnInit(): void {
    this.started = true;
    const get = this.query();
    this.store.init(this.runId(), filtersFromQuery(get), parseTradeKey(get('trade')));
  }

  protected position(): number {
    const k = this.store.openKey();
    return k ? this.store.items().findIndex((t) => tradeRowKey(t) === tradeKeyOf(k)) : -1;
  }

  protected chipLabel(key: string, value: string | number): string {
    if (key === 'minR') return `R ≥ ${value}`;
    if (key === 'maxR') return `R ≤ ${value}`;
    return `${key}: ${value}`;
  }

  protected open(t: Trade): void {
    this.store.openTrade(t);
    this.sync();
  }

  protected close(): void {
    this.store.closeTrade();
    this.sync();
  }

  protected step(dir: 1 | -1): void {
    if (dir === 1) this.store.nextTrade();
    else this.store.prevTrade();
    this.sync();
  }

  protected removeFilter(k: keyof Filters): void {
    this.store.removeFilter(k);
    this.sync();
  }

  protected clearFilters(): void {
    this.store.clearFilters();
    this.sync();
  }

  protected filterByGroup(g: TradeGroup): void {
    this.close();
    this.viewGroup.emit({ dimension: g.dimension, bucket: g.bucket });
  }

  protected retryDetail(): void {
    const k = this.store.openKey();
    if (k) this.store.openTrade(k);
  }

  protected commentTrade(): void {
    const k = this.store.openKey();
    if (!k) return;
    this.comment.emit({ type: 'TRADE', ref: { instrumentId: k.instrumentId, tradeNo: k.tradeNo } });
    this.close(); // ngăn modal che khung thảo luận: đóng để người dùng gõ comment
  }

  /** Ghi bộ lọc và lệnh đang mở lên URL (khoá không dùng thì null). */
  private sync(): void {
    if (!this.started) return;
    const f = this.store.filters();
    const k = this.store.openKey();
    const q: Record<string, string | null> = { instrument: null, exitReason: null, window: null, year: null, minR: null, maxR: null, dimension: null, bucket: null, trade: k ? tradeKeyOf(k) : null };
    for (const [key, v] of Object.entries(f)) if (v !== null && v !== undefined && v !== '') q[key] = String(v);
    this.queryChange.emit(q);
  }
}
