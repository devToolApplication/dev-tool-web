import { ChangeDetectionStrategy, Component, computed, input, output, signal } from '@angular/core';
import type { TableConfig, TableSort } from '@shared/ui/patterns/table/table-config.model';
import { formatNumber, formatPercent, formatR } from '@shared/utils/number-format';
import type { InstrumentStat } from '../../../models/run/run.model';

@Component({
  selector: 'tb-run-instruments-tab',
  standalone: false,
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <app-table
      [config]="config()"
      [rows]="sorted()"
      [clickableRows]="true"
      [sort]="sort()"
      (sortChange)="sort.set($event)"
      (rowClick)="openTrades.emit($event.instrumentId)"
    ></app-table>
  `,
})
export class RunInstrumentsTabComponent {
  readonly stats = input<readonly InstrumentStat[]>([]);
  /** Bằng chứng `INSTRUMENT` tô dòng coin. */
  readonly highlight = input<string | null>(null);
  readonly openTrades = output<string>();

  /** Mặc định sắp theo tổng R giảm dần. */
  protected readonly sort = signal<TableSort>({ key: 'totalR', direction: 'desc' });
  protected readonly sorted = computed(() => {
    const { key, direction } = this.sort();
    const k = key as keyof InstrumentStat;
    const dir = direction === 'asc' ? 1 : -1;
    return [...this.stats()].sort((a, b) => {
      const x = a[k];
      const y = b[k];
      return (typeof x === 'string' ? x.localeCompare(String(y)) : (x as number) - (y as number)) * dir;
    });
  });
  protected readonly config = computed<TableConfig<InstrumentStat>>(() => ({
    rowKey: (r) => r.instrumentId,
    mobileLayout: 'cards',
    rowClass: (r) => (r.instrumentId === this.highlight() ? 'is-highlight' : null),
    emptyTitle: 'tradeBot.runReport.noInstruments',
    columns: [
      { key: 'instrumentId', header: 'tradeBot.runReport.col.coin', type: 'text', value: (r) => r.instrumentId, mono: true, mobilePriority: 1, sortable: true },
      { key: 'trades', header: 'tradeBot.runReport.col.trades', type: 'number', value: (r) => formatNumber(r.trades), align: 'end', mono: true, sortable: true, mobilePriority: 3 },
      { key: 'winRatePct', header: 'tradeBot.runReport.col.winRate', type: 'number', value: (r) => formatPercent(r.winRatePct), align: 'end', mono: true, sortable: true, hideBelow: 'md' },
      { key: 'avgR', header: 'tradeBot.runReport.col.avgR', type: 'number', value: (r) => formatR(r.avgR), align: 'end', mono: true, sortable: true, hideBelow: 'md' },
      { key: 'totalR', header: 'tradeBot.runReport.col.totalR', type: 'number', value: (r) => formatR(r.totalR), align: 'end', mono: true, sortable: true, mobilePriority: 2, tone: (r) => (r.totalR < 0 ? 'danger' : r.totalR > 0 ? 'success' : null) },
    ],
  }));
}
