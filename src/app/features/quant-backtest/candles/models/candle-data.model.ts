import type { TableConfig } from '@shared/ui/patterns/table';
import type { FilterPanelField } from '@shared/ui/layout/filter-panel/filter-panel.component';

export type MarketType = 'SPOT' | 'USD_M_FUTURES' | 'COIN_M_FUTURES' | 'PERPETUAL_FUTURES';
export type DatasetStatus = 'PENDING' | 'PROCESSING' | 'READY' | 'FAILED';
export type IngestionMode = 'BACKFILL' | 'INCREMENTAL';
export type CandleTimeframe = '1m' | '5m' | '15m' | '1h' | '4h';
export type CandleDirection = 'before' | 'after';
export type DatasetJobStatus = 'STARTED' | 'RUNNING' | 'COMPLETED' | 'FAILED';

export interface QuantEnvelope<T> {
  traceId?: string;
  path?: string;
  status: number;
  errorCode: string | null;
  errorMessage: string | null;
  data: T;
}

export interface DatasetItemDto {
  datasetVersion: string;
  provider: string;
  venue: string;
  assetClass: string;
  marketType: MarketType;
  instrumentIds: string[];
  timeframe: string;
  start: string;
  end: string;
  barCount: number;
  status: DatasetStatus;
  createdAt: string;
  completedAt: string | null;
  ingestionMode: IngestionMode;
  parentDatasetVersion: string | null;
}

export interface DatasetListMetadataDto {
  nextCursor: string | null;
  hasMore: boolean;
  direction: 'after' | 'before';
  limit: number;
}

export interface DatasetDataEnvelopeDto {
  items: DatasetItemDto[];
  metadata: DatasetListMetadataDto;
}

export interface CandleItemDto {
  timestamp: string;
  instrumentId: string;
  open: string;
  high: string;
  low: string;
  close: string;
  volume: string;
}

export interface CandleListMetadataDto {
  nextCursor: string | null;
  previousCursor: string | null;
  hasMore: boolean;
  direction: 'before' | 'after';
  limit: number;
  range: {
    start: string;
    end: string;
    inclusive: boolean;
  };
}

export interface CandleDataEnvelopeDto {
  items: CandleItemDto[];
  metadata: CandleListMetadataDto;
}

export interface CreateBackfillJobRequestDto {
  mode: 'BACKFILL';
  provider: string;
  marketType: MarketType;
  instrumentIds: string[];
  start: string;
  end: string;
}

export interface CreateIncrementalJobRequestDto {
  mode: 'INCREMENTAL';
  baseDatasetVersion: string;
  provider: string;
  marketType: MarketType;
  instrumentIds: string[];
  end: string;
}

export type CreateDatasetJobRequestDto =
  | CreateBackfillJobRequestDto
  | CreateIncrementalJobRequestDto;

export interface CreateDatasetJobResponseDto {
  jobRunId: string;
  jobConfigCode: string;
  status: DatasetJobStatus;
}

export interface DatasetJobDownstreamErrorDto {
  code: string;
  message: string;
  correlationId?: string;
  fieldErrors?: Array<{ field?: string; message: string }>;
}

export interface DatasetJobDetailDto {
  jobRunId: string;
  jobConfigCode: string;
  status: DatasetJobStatus;
  terminalResult: unknown | null;
  downstreamError: DatasetJobDownstreamErrorDto | null;
}

export interface DatasetQueryParams {
  status?: DatasetStatus[];
  marketType?: MarketType | string;
  provider?: string;
  instrumentId?: string;
  cursor?: string;
  limit?: number;
}

export interface CandleQueryParams {
  instrumentId: string;
  timeframe: CandleTimeframe;
  start?: string;
  end?: string;
  cursor?: string;
  direction?: CandleDirection;
  limit?: number;
}

export const MARKET_TYPE_I18N_MAP: Record<MarketType, string> = {
  SPOT: 'quantBacktest.candles.marketType.spot',
  USD_M_FUTURES: 'quantBacktest.candles.marketType.usdMFutures',
  COIN_M_FUTURES: 'quantBacktest.candles.marketType.coinMFutures',
  PERPETUAL_FUTURES: 'quantBacktest.candles.marketType.perpetualFutures',
};

export const DATASET_STATUS_I18N_MAP: Record<DatasetStatus, string> = {
  PENDING: 'quantBacktest.candles.status.pending',
  PROCESSING: 'quantBacktest.candles.status.processing',
  READY: 'quantBacktest.candles.status.ready',
  FAILED: 'quantBacktest.candles.status.failed',
};

export const DATASET_STATUS_BADGE_VARIANT_MAP: Record<
  DatasetStatus,
  'default' | 'success' | 'warning' | 'danger' | 'info'
> = {
  PENDING: 'warning',
  PROCESSING: 'info',
  READY: 'success',
  FAILED: 'danger',
};

export const INGESTION_MODE_I18N_MAP: Record<IngestionMode, string> = {
  BACKFILL: 'quantBacktest.candles.mode.backfill',
  INCREMENTAL: 'quantBacktest.candles.mode.incremental',
};

export const DATASET_JOB_STATUS_I18N_MAP: Record<DatasetJobStatus | string, string> = {
  STARTED: 'quantBacktest.candles.jobStatus.started',
  RUNNING: 'quantBacktest.candles.jobStatus.running',
  COMPLETED: 'quantBacktest.candles.jobStatus.completed',
  FAILED: 'quantBacktest.candles.jobStatus.failed',
};

export const TIMEFRAMES: CandleTimeframe[] = ['1m', '5m', '15m', '1h', '4h'];

export function buildDatasetsTableConfig(options: {
  onView: (row: DatasetItemDto) => void;
  onSync: (row: DatasetItemDto) => void;
  onDelete: (row: DatasetItemDto) => void;
}): TableConfig<DatasetItemDto> {
  return {
    title: 'quantBacktest.candles.table.title',
    emptyTitle: 'quantBacktest.candles.table.emptyTitle',
    emptyDescription: 'quantBacktest.candles.table.emptyDescription',
    errorTitle: 'quantBacktest.candles.table.errorTitle',
    density: 'comfortable',
    pagination: false,
    rowClickable: true,
    rowKey: 'datasetVersion',
    columns: [
      {
        field: 'datasetVersion',
        header: 'quantBacktest.candles.col.datasetVersion',
        customTemplateKey: 'datasetVersion',
        minWidth: '220px',
      },
      {
        field: 'marketType',
        header: 'quantBacktest.candles.col.marketType',
        customTemplateKey: 'marketType',
        width: '150px',
        align: 'center',
      },
      {
        field: 'instrumentIds',
        header: 'quantBacktest.candles.col.instruments',
        customTemplateKey: 'instruments',
        minWidth: '150px',
      },
      {
        field: 'status',
        header: 'quantBacktest.candles.col.status',
        customTemplateKey: 'status',
        width: '130px',
        align: 'center',
      },
      {
        field: 'barCount',
        header: 'quantBacktest.candles.col.barCount',
        type: 'number',
        width: '120px',
        align: 'right',
      },
      {
        field: 'start',
        header: 'quantBacktest.candles.col.range',
        customTemplateKey: 'dateRange',
        minWidth: '200px',
      },
      {
        field: 'ingestionMode',
        header: 'quantBacktest.candles.col.ingestionMode',
        customTemplateKey: 'ingestionMode',
        width: '130px',
        align: 'center',
      },
      {
        field: 'actions',
        header: 'quantBacktest.candles.col.actions',
        type: 'actions',
        width: '140px',
        align: 'center',
        actions: [
          {
            label: 'quantBacktest.candles.action.view',
            id: 'view',
            icon: 'pi pi-chart-bar',
            tooltip: 'quantBacktest.candles.action.viewTooltip',
            variant: 'ghost',
            onClick: options.onView,
          },
          {
            label: 'quantBacktest.candles.action.syncIncremental',
            id: 'sync',
            icon: 'pi pi-refresh',
            tooltip: 'quantBacktest.candles.action.syncTooltip',
            variant: 'ghost',
            onClick: options.onSync,
          },
          {
            label: 'quantBacktest.candles.action.delete',
            id: 'delete',
            icon: 'pi pi-trash',
            tooltip: 'quantBacktest.candles.action.deleteTooltip',
            variant: 'destructive',
            onClick: options.onDelete,
          },
        ],
      },
    ],
  };
}

export function buildDatasetsFilterFields(): FilterPanelField[] {
  return [
    {
      key: 'status',
      label: 'quantBacktest.candles.filter.status',
      type: 'select',
      options: [
        { label: 'quantBacktest.candles.filter.statusAll', value: null },
        { label: 'quantBacktest.candles.status.ready', value: 'READY' },
        { label: 'quantBacktest.candles.status.processing', value: 'PROCESSING' },
        { label: 'quantBacktest.candles.status.pending', value: 'PENDING' },
        { label: 'quantBacktest.candles.status.failed', value: 'FAILED' },
      ],
    },
    {
      key: 'marketType',
      label: 'quantBacktest.candles.filter.marketType',
      type: 'select',
      options: [
        { label: 'quantBacktest.candles.filter.marketTypeAll', value: null },
        { label: 'quantBacktest.candles.marketType.spot', value: 'SPOT' },
        { label: 'quantBacktest.candles.marketType.usdMFutures', value: 'USD_M_FUTURES' },
        { label: 'quantBacktest.candles.marketType.coinMFutures', value: 'COIN_M_FUTURES' },
        { label: 'quantBacktest.candles.marketType.perpetualFutures', value: 'PERPETUAL_FUTURES' },
      ],
    },
    {
      key: 'provider',
      label: 'quantBacktest.candles.filter.provider',
      type: 'text',
      placeholder: 'quantBacktest.candles.filter.providerPlaceholder',
    },
    {
      key: 'instrumentId',
      label: 'quantBacktest.candles.filter.instrument',
      type: 'text',
      placeholder: 'quantBacktest.candles.filter.instrumentPlaceholder',
    },
  ];
}
