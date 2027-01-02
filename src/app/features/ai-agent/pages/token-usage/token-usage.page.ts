import { ChangeDetectionStrategy, Component, computed, inject, signal } from '@angular/core';
import { I18nService } from '@core/i18n/i18n.service';
import { formatMonthDay } from '@shared/utils/date-time';
import type { FilterPanelField } from '@shared/ui/layout/filter-panel/filter-panel.component';
import type { TableConfig } from '@shared/ui/patterns/table/table-config.model';
import { daysCsv, hasUsage, totals } from '../../models/token-usage.vm';
import { formatCompactTokens, formatTokenCount } from '../../models/token-usage.format';
import type { TokenUsageDay } from '../../models/token-usage.model';
import { TokenUsageStore } from '../../stores/token-usage.store';

type DayRow = TokenUsageDay & { readonly total: number };

const DAY_MS = 24 * 60 * 60 * 1000;

function isValidRange(from: string, to: string): boolean {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(from) || !/^\d{4}-\d{2}-\d{2}$/.test(to)) return false;
  const start = Date.parse(`${from}T00:00:00.000Z`);
  const end = Date.parse(`${to}T00:00:00.000Z`);
  if (!Number.isFinite(start) || !Number.isFinite(end)) return false;
  if (new Date(start).toISOString().slice(0, 10) !== from) return false;
  if (new Date(end).toISOString().slice(0, 10) !== to) return false;
  const days = (end - start) / DAY_MS + 1;
  return days >= 1 && days <= 90;
}

function dateInputValue(value: Date | null | undefined): string | null {
  return value instanceof Date && Number.isFinite(value.getTime())
    ? value.toISOString().slice(0, 10)
    : null;
}

@Component({
  selector: 'ai-token-usage-page',
  standalone: false,
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './token-usage.page.html',
  styleUrl: './token-usage.page.css',
})
export class TokenUsagePage {
  readonly store = inject(TokenUsageStore);
  private readonly i18n = inject(I18nService);
  readonly locale = this.i18n.language;
  readonly rangeChoice = signal<'7d' | '30d' | 'custom'>('7d');
  readonly includeCache = signal(true);
  readonly invalidRange = signal(false);
  readonly reportHasUsage = computed(() => hasUsage(this.store.report()));
  readonly empty = computed(() => this.store.report() !== null && !this.reportHasUsage());
  readonly filterValues = computed(() => ({
    provider: this.store.query().provider ?? '',
    model: this.store.query().model ?? '',
  }));
  readonly dateRange = computed(() => {
    const query = this.store.query();
    return [
      query.from ? new Date(`${query.from}T00:00:00.000Z`) : null,
      query.to ? new Date(`${query.to}T00:00:00.000Z`) : null,
    ];
  });
  readonly filterFields = computed<FilterPanelField[]>(() => {
    const report = this.store.report();
    return [
      {
        key: 'provider',
        label: 'aiAgent.tokenUsage.provider',
        type: 'select',
        inline: true,
        options: [
          { label: 'aiAgent.tokenUsage.allProviders', value: '' },
          ...(report?.providers ?? []).map((provider) => ({ label: provider, value: provider })),
        ],
        showEmptyValueLabel: true,
      },
      {
        key: 'model',
        label: 'aiAgent.tokenUsage.model',
        type: 'select',
        inline: true,
        options: [
          { label: 'aiAgent.tokenUsage.allModels', value: '' },
          ...(report?.modelOptions ?? []).map((model) => ({ label: model, value: model })),
        ],
        showEmptyValueLabel: true,
      },
    ];
  });
  readonly reportTotals = computed(() => {
    const report = this.store.report();
    return report ? totals(report) : { newInput: 0, cachedInput: 0, output: 0, total: 0, tasks: 0 };
  });
  readonly todayTotal = computed(() => {
    const { from, to } = this.store.query();
    const today = new Date(Date.now() + 7 * 60 * 60 * 1000).toISOString().slice(0, 10);
    if (today < from || today > to) return null;
    const day = this.store.report()?.days.find((item) => item.date === today);
    return day ? day.newInput + day.cachedInput + day.output : 0;
  });
  readonly days = computed<readonly DayRow[]>(() =>
    [...(this.store.report()?.days ?? [])]
      .sort((left, right) => right.date.localeCompare(left.date))
      .map((day) => ({ ...day, total: day.newInput + day.cachedInput + day.output })),
  );
  readonly chartSeries = computed(() => [
    { key: 'newInput', labelKey: 'aiAgent.tokenUsage.newInput', color: '--app-token-new' },
    ...(this.includeCache()
      ? [
          {
            key: 'cachedInput',
            labelKey: 'aiAgent.tokenUsage.cachedInput',
            color: '--app-token-cache',
          },
        ]
      : []),
    { key: 'output', labelKey: 'aiAgent.tokenUsage.output', color: '--app-token-output' },
  ]);
  readonly chartBars = computed(() =>
    [...(this.store.report()?.days ?? [])]
      .sort((left, right) => left.date.localeCompare(right.date))
      .map((day) => ({
        label: formatMonthDay(day.date, this.i18n.language()),
        values: {
          newInput: day.newInput,
          cachedInput: day.cachedInput,
          output: day.output,
        },
        valueText: formatCompactTokens(
          day.newInput + day.cachedInput + day.output,
          this.i18n.language(),
        ),
        highlighted:
          day.date === new Date(Date.now() + 7 * 60 * 60 * 1000).toISOString().slice(0, 10),
      })),
  );
  readonly dayTableConfig: TableConfig<DayRow> = {
    rowKey: (row) => row.date,
    mobileLayout: 'scroll',
    columns: [
      {
        key: 'date',
        header: 'aiAgent.tokenUsage.date',
        type: 'text',
        mobilePriority: 1,
        value: (row) => row.date,
      },
      {
        key: 'tasks',
        header: 'aiAgent.tokenUsage.tasks',
        type: 'number',
        align: 'end',
        mono: true,
        hideBelow: 'md',
        value: (row) => formatTokenCount(row.tasks, this.i18n.language()),
      },
      {
        key: 'newInput',
        header: 'aiAgent.tokenUsage.newInput',
        type: 'number',
        align: 'end',
        mono: true,
        hideBelow: 'md',
        value: (row) => formatTokenCount(row.newInput, this.i18n.language()),
      },
      {
        key: 'cachedInput',
        header: 'aiAgent.tokenUsage.cachedInput',
        type: 'number',
        align: 'end',
        mono: true,
        hideBelow: 'md',
        value: (row) => formatTokenCount(row.cachedInput, this.i18n.language()),
      },
      {
        key: 'output',
        header: 'aiAgent.tokenUsage.output',
        type: 'number',
        align: 'end',
        mono: true,
        hideBelow: 'md',
        value: (row) => formatTokenCount(row.output, this.i18n.language()),
      },
      {
        key: 'total',
        header: 'aiAgent.tokenUsage.total',
        type: 'number',
        align: 'end',
        mono: true,
        mobilePriority: 2,
        value: (row) => formatTokenCount(row.total, this.i18n.language()),
      },
    ],
    emptyTitle: 'aiAgent.tokenUsage.noDays',
    emptyDescription: 'aiAgent.tokenUsage.noDaysDescription',
  };

  onRefresh(): void {
    this.store.load();
  }

  onRangeChange(range: '7d' | '30d' | { from: string; to: string }): void {
    if (typeof range === 'string') {
      this.rangeChoice.set(range);
      this.invalidRange.set(false);
      this.store.setRange(range);
      return;
    }
    this.rangeChoice.set('custom');
    this.invalidRange.set(!isValidRange(range.from, range.to));
    if (!this.invalidRange()) this.store.setRange(range);
  }

  onProviderChange(provider: string | undefined): void {
    this.store.setProvider(provider);
  }

  onModelChange(model: string | undefined): void {
    this.store.setModel(model);
  }

  onRangeChoiceChange(value: string | number | boolean | null): void {
    if (value === '7d' || value === '30d') this.onRangeChange(value);
    else if (value === 'custom') this.rangeChoice.set('custom');
  }

  onCustomRangeChange(value: unknown): void {
    if (!Array.isArray(value)) return;
    const from = dateInputValue(value[0]);
    const to = dateInputValue(value[1]);
    this.rangeChoice.set('custom');
    if (!from || !to) return;
    this.onRangeChange({ from, to });
  }

  onFilterValueChange(values: Record<string, unknown>): void {
    const query = this.store.query();
    const provider =
      typeof values['provider'] === 'string' && values['provider'] ? values['provider'] : undefined;
    const model =
      typeof values['model'] === 'string' && values['model'] ? values['model'] : undefined;
    if (provider !== query.provider) this.onProviderChange(provider);
    if (model !== query.model) this.onModelChange(model);
  }

  toggleCache(value: string | number | boolean | null): void {
    this.includeCache.set(value !== 'uncached');
  }

  emptyDescription(): string {
    const dataFrom = this.store.report()?.dataFrom;
    return dataFrom
      ? `${this.i18n.t('aiAgent.tokenUsage.emptyDescription')} ${dataFrom}`
      : this.i18n.t('aiAgent.tokenUsage.emptyDescriptionUnknown');
  }

  text(key: string): string {
    return this.i18n.t(key);
  }

  downloadCsv(): void {
    const query = this.store.query();
    const csv = daysCsv(this.store.report()?.days ?? []);
    const url = URL.createObjectURL(new Blob([csv], { type: 'text/csv;charset=utf-8' }));
    const anchor = document.createElement('a');
    anchor.href = url;
    anchor.download = `token-usage_${query.from}_${query.to}.csv`;
    anchor.click();
    URL.revokeObjectURL(url);
  }
}
