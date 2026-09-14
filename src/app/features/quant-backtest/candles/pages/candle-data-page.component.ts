import {
  ChangeDetectionStrategy,
  Component,
  OnInit,
  computed,
  inject,
  signal,
} from '@angular/core';
import type { ActionToolbarAction } from '@shared/ui/layout/action-toolbar/action-toolbar.component';
import type { TableAction } from '@shared/ui/patterns/table';
import { ToastService } from '../../../../core/notifications/toast.service';
import { CandleDataApiService, extractCandleApiError } from '../api/candle-data-api.service';
import { datetimeLocalToUtcIso } from '../models/candle-date-time';
import type {
  CandleItemDto,
  CandleTimeframe,
  DatasetItemDto,
  DatasetQueryParams,
  DatasetStatus,
  IngestionMode,
  MarketType,
} from '../models/candle-data.model';
import {
  DATASET_STATUS_BADGE_VARIANT_MAP,
  DATASET_STATUS_I18N_MAP,
  INGESTION_MODE_I18N_MAP,
  MARKET_TYPE_I18N_MAP,
  buildDatasetsFilterFields,
  buildDatasetsTableConfig,
} from '../models/candle-data.model';

// ponytail: smart page managing dataset inventory and candle inspection; add real-time candle stream when market WebSocket gateway is linked
@Component({
  selector: 'app-candle-data-page',
  standalone: false,
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './candle-data-page.component.html',
  styleUrl: './candle-data-page.component.css',
})
export class CandleDataPageComponent implements OnInit {
  private readonly api = inject(CandleDataApiService);
  private readonly toast = inject(ToastService);

  readonly loading = signal(false);
  readonly error = signal<string | null>(null);
  readonly errorCode = signal<string | null>(null);
  readonly datasets = signal<DatasetItemDto[]>([]);

  readonly filterFields = buildDatasetsFilterFields();
  readonly filterValues = signal<Record<string, unknown>>({});

  readonly breadcrumb = [
    { label: 'quantBacktest.breadcrumb.root' },
    { label: 'quantBacktest.breadcrumb.candles' },
  ];

  readonly pageActions: ActionToolbarAction[] = [
    {
      id: 'new-backfill',
      label: 'quantBacktest.candles.action.newBackfill',
      icon: 'pi pi-plus',
      variant: 'primary',
    },
    {
      id: 'refresh',
      label: 'quantBacktest.common.refresh',
      icon: 'pi pi-refresh',
      variant: 'secondary',
    },
  ];

  // Drawer / Candle Chart State
  readonly drawerOpen = signal(false);
  readonly selectedDataset = signal<DatasetItemDto | null>(null);
  readonly selectedTimeframe = signal<CandleTimeframe>('1m');
  readonly candles = signal<CandleItemDto[]>([]);
  readonly candlesLoading = signal(false);
  readonly candlesError = signal<string | null>(null);
  readonly candlesErrorCode = signal<string | null>(null);
  readonly candleRangeStart = signal('');
  readonly candleRangeEnd = signal('');

  // Dialogs
  readonly jobDialogOpen = signal(false);
  readonly jobDialogMode = signal<IngestionMode>('BACKFILL');
  readonly jobBaseDataset = signal<DatasetItemDto | null>(null);

  readonly deleteDialogOpen = signal(false);
  readonly datasetToDelete = signal<DatasetItemDto | null>(null);

  // Summary Metrics
  readonly totalBars = computed(() =>
    this.datasets().reduce((acc, curr) => acc + (curr.barCount || 0), 0),
  );
  readonly readyCount = computed(() => this.datasets().filter((d) => d.status === 'READY').length);
  readonly activeCount = computed(
    () => this.datasets().filter((d) => d.status === 'PROCESSING' || d.status === 'PENDING').length,
  );

  readonly tableConfig = buildDatasetsTableConfig({
    onView: (row) => this.selectDataset(row),
    onSync: (row) => this.openSyncDialog(row),
    onDelete: (row) => this.openDeleteDialog(row),
  });

  ngOnInit(): void {
    this.loadDatasets();
  }

  loadDatasets(): void {
    this.loading.set(true);
    this.error.set(null);
    this.errorCode.set(null);

    const f = this.filterValues();
    const query: DatasetQueryParams = {
      status: f['status'] ? [f['status'] as DatasetStatus] : undefined,
      marketType: f['marketType'] ? (f['marketType'] as MarketType) : undefined,
      provider:
        typeof f['provider'] === 'string' && f['provider'].trim()
          ? f['provider'].trim()
          : undefined,
      instrumentId:
        typeof f['instrumentId'] === 'string' && f['instrumentId'].trim()
          ? f['instrumentId'].trim()
          : undefined,
    };

    this.api.getDatasets(query).subscribe({
      next: (res) => {
        this.datasets.set(res.items || []);
        this.loading.set(false);
      },
      error: (err: unknown) => {
        const parsed = extractCandleApiError(err);
        this.error.set(parsed.message);
        this.errorCode.set(parsed.code);
        this.loading.set(false);
        // Preserve stale datasets on refresh failure - do not wipe
      },
    });
  }

  onToolbarAction(action: ActionToolbarAction): void {
    if (action.id === 'new-backfill') {
      this.jobDialogMode.set('BACKFILL');
      this.jobBaseDataset.set(null);
      this.jobDialogOpen.set(true);
    } else if (action.id === 'refresh') {
      this.loadDatasets();
    }
  }

  onFilterApply(values: Record<string, unknown>): void {
    this.filterValues.set(values);
    this.loadDatasets();
  }

  onFilterReset(): void {
    this.filterValues.set({});
    this.loadDatasets();
  }

  onRowClick(row: DatasetItemDto): void {
    this.selectDataset(row);
  }

  onActionClick(event: { action: TableAction<DatasetItemDto>; row: DatasetItemDto }): void {
    if (event.action.id === 'view') {
      this.selectDataset(event.row);
    } else if (event.action.id === 'sync') {
      this.openSyncDialog(event.row);
    } else if (event.action.id === 'delete') {
      this.openDeleteDialog(event.row);
    }
  }

  selectDataset(dataset: DatasetItemDto): void {
    this.selectedDataset.set(dataset);
    this.selectedTimeframe.set('1m');
    this.candleRangeStart.set('');
    this.candleRangeEnd.set('');
    this.drawerOpen.set(true);
    this.loadCandles(dataset, '1m', { start: '', end: '' });
  }

  onTimeframeChange(tf: CandleTimeframe): void {
    this.selectedTimeframe.set(tf);
    const ds = this.selectedDataset();
    if (ds) {
      this.loadCandles(ds, tf);
    }
  }

  onCandleRangeApply(range: { start: string; end: string }): void {
    this.candleRangeStart.set(range.start);
    this.candleRangeEnd.set(range.end);

    const ds = this.selectedDataset();
    if (ds) {
      this.loadCandles(ds, this.selectedTimeframe(), range);
    }
  }

  loadCandles(
    dataset: DatasetItemDto,
    tf: CandleTimeframe,
    range: { start?: string; end?: string } = {
      start: this.candleRangeStart(),
      end: this.candleRangeEnd(),
    },
  ): void {
    this.candlesLoading.set(true);
    this.candlesError.set(null);
    this.candlesErrorCode.set(null);

    const instrumentId = dataset.instrumentIds[0] || '';
    const start = range.start ? datetimeLocalToUtcIso(range.start) : '';
    const end = range.end ? datetimeLocalToUtcIso(range.end) : '';

    this.api
      .getCandles(dataset.datasetVersion, {
        instrumentId,
        timeframe: tf,
        ...(start ? { start } : {}),
        ...(end ? { end } : {}),
      })
      .subscribe({
        next: (res) => {
          this.candles.set(res.items || []);
          this.candlesLoading.set(false);
        },
        error: (err: unknown) => {
          const parsed = extractCandleApiError(err);
          this.candlesError.set(parsed.message);
          this.candlesErrorCode.set(parsed.code);
          this.candlesLoading.set(false);
        },
      });
  }

  openSyncDialog(dataset: DatasetItemDto): void {
    this.jobDialogMode.set('INCREMENTAL');
    this.jobBaseDataset.set(dataset);
    this.jobDialogOpen.set(true);
  }

  openDeleteDialog(dataset: DatasetItemDto): void {
    this.datasetToDelete.set(dataset);
    this.deleteDialogOpen.set(true);
  }

  onJobCompleted(): void {
    this.loadDatasets();
  }

  onDatasetDeleted(datasetVersion: string): void {
    if (this.selectedDataset()?.datasetVersion === datasetVersion) {
      this.drawerOpen.set(false);
      this.selectedDataset.set(null);
    }
    this.loadDatasets();
  }

  getMarketTypeI18nKey(mt: MarketType): string {
    return MARKET_TYPE_I18N_MAP[mt] ?? mt;
  }

  getStatusI18nKey(status: DatasetStatus): string {
    return DATASET_STATUS_I18N_MAP[status] ?? status;
  }

  getStatusVariant(status: DatasetStatus): 'default' | 'success' | 'warning' | 'danger' | 'info' {
    return DATASET_STATUS_BADGE_VARIANT_MAP[status] ?? 'default';
  }

  getIngestionModeI18nKey(mode: IngestionMode): string {
    return INGESTION_MODE_I18N_MAP[mode] ?? mode;
  }
}
