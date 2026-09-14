import { ComponentFixture, TestBed } from '@angular/core/testing';
import { NO_ERRORS_SCHEMA, Pipe, PipeTransform } from '@angular/core';
import { of, throwError } from 'rxjs';
import { describe, beforeEach, it, expect, vi } from 'vitest';
import { CandleDataPageComponent } from './candle-data-page.component';
import { CandleDataApiService } from '../api/candle-data-api.service';
import { ToastService } from '../../../../core/notifications/toast.service';
import { CandleChartComponent } from '../components/candle-chart/candle-chart.component';
import { DatasetJobDialogComponent } from '../components/dataset-job-dialog/dataset-job-dialog.component';
import { DatasetDeleteDialogComponent } from '../components/dataset-delete-dialog/dataset-delete-dialog.component';
import type {
  CandleDataEnvelopeDto,
  DatasetDataEnvelopeDto,
  DatasetItemDto,
} from '../models/candle-data.model';

@Pipe({ name: 'translateContent', standalone: false })
class TranslateContentPipeStub implements PipeTransform {
  transform(value: unknown): string {
    return String(value ?? '');
  }
}

describe('CandleDataPageComponent', () => {
  let component: CandleDataPageComponent;
  let fixture: ComponentFixture<CandleDataPageComponent>;
  let apiServiceMock: {
    getDatasets: ReturnType<typeof vi.fn>;
    getCandles: ReturnType<typeof vi.fn>;
    deleteDataset: ReturnType<typeof vi.fn>;
  };
  let toastMock: {
    info: ReturnType<typeof vi.fn>;
    success: ReturnType<typeof vi.fn>;
    error: ReturnType<typeof vi.fn>;
  };

  const sampleDatasets: DatasetItemDto[] = [
    {
      datasetVersion: 'binance-usdm-btcusdt-202601',
      provider: 'BINANCE',
      venue: 'BINANCE',
      assetClass: 'CRYPTO',
      marketType: 'USD_M_FUTURES',
      instrumentIds: ['BTCUSDT-PERP'],
      timeframe: '1m',
      start: '2026-01-01T00:00:00Z',
      end: '2026-01-31T23:59:00Z',
      barCount: 44640,
      status: 'READY',
      createdAt: '2026-02-01T00:00:00Z',
      completedAt: '2026-02-01T00:05:00Z',
      ingestionMode: 'BACKFILL',
      parentDatasetVersion: null,
    },
    {
      datasetVersion: 'binance-spot-ethusdt-202601',
      provider: 'BINANCE',
      venue: 'BINANCE',
      assetClass: 'CRYPTO',
      marketType: 'SPOT',
      instrumentIds: ['ETHUSDT'],
      timeframe: '1m',
      start: '2026-01-01T00:00:00Z',
      end: '2026-01-15T23:59:00Z',
      barCount: 21600,
      status: 'PROCESSING',
      createdAt: '2026-02-01T00:00:00Z',
      completedAt: null,
      ingestionMode: 'BACKFILL',
      parentDatasetVersion: null,
    },
  ];

  const sampleCandlesEnvelope: CandleDataEnvelopeDto = {
    items: [
      {
        timestamp: '2026-01-01T00:00:00Z',
        instrumentId: 'BTCUSDT-PERP',
        open: '42000.00',
        high: '42100.00',
        low: '41900.00',
        close: '42050.00',
        volume: '10.5',
      },
    ],
    metadata: {
      nextCursor: null,
      previousCursor: null,
      hasMore: false,
      direction: 'before',
      limit: 500,
      range: { start: '2026-01-01T00:00:00Z', end: '2026-01-31T23:59:00Z', inclusive: true },
    },
  };

  beforeEach(async () => {
    apiServiceMock = {
      getDatasets: vi.fn().mockReturnValue(
        of<DatasetDataEnvelopeDto>({
          items: sampleDatasets,
          metadata: { nextCursor: null, hasMore: false, direction: 'after', limit: 50 },
        }),
      ),
      getCandles: vi.fn().mockReturnValue(of<CandleDataEnvelopeDto>(sampleCandlesEnvelope)),
      deleteDataset: vi.fn().mockReturnValue(of(undefined)),
    };

    toastMock = {
      info: vi.fn(),
      success: vi.fn(),
      error: vi.fn(),
    };

    await TestBed.configureTestingModule({
      declarations: [
        CandleDataPageComponent,
        CandleChartComponent,
        DatasetJobDialogComponent,
        DatasetDeleteDialogComponent,
        TranslateContentPipeStub,
      ],
      providers: [
        { provide: CandleDataApiService, useValue: apiServiceMock },
        { provide: ToastService, useValue: toastMock },
      ],
      schemas: [NO_ERRORS_SCHEMA],
    }).compileComponents();

    fixture = TestBed.createComponent(CandleDataPageComponent);
    component = fixture.componentInstance;
  });

  it('loads datasets on init and computes summary metrics', () => {
    fixture.detectChanges();

    expect(apiServiceMock.getDatasets).toHaveBeenCalledTimes(1);
    expect(component.datasets().length).toBe(2);
    expect(component.readyCount()).toBe(1);
    expect(component.activeCount()).toBe(1);
    expect(component.totalBars()).toBe(66240);
  });

  it('selects dataset, opens drawer and loads 1m candles', () => {
    fixture.detectChanges();
    component.selectDataset(sampleDatasets[0]);

    expect(component.drawerOpen()).toBe(true);
    expect(component.selectedDataset()).toBe(sampleDatasets[0]);
    expect(component.selectedTimeframe()).toBe('1m');
    expect(apiServiceMock.getCandles).toHaveBeenCalledWith('binance-usdm-btcusdt-202601', {
      instrumentId: 'BTCUSDT-PERP',
      timeframe: '1m',
    });
    expect(component.candles().length).toBe(1);
  });

  it('reloads candles when timeframe changes', () => {
    fixture.detectChanges();
    component.selectDataset(sampleDatasets[0]);
    apiServiceMock.getCandles.mockClear();

    component.onTimeframeChange('15m');

    expect(component.selectedTimeframe()).toBe('15m');
    expect(apiServiceMock.getCandles).toHaveBeenCalledWith('binance-usdm-btcusdt-202601', {
      instrumentId: 'BTCUSDT-PERP',
      timeframe: '15m',
    });
  });

  it('loads candles for the selected UTC date range', () => {
    fixture.detectChanges();
    component.selectDataset(sampleDatasets[0]);
    apiServiceMock.getCandles.mockClear();

    component.onCandleRangeApply({
      start: '2026-01-31T23:00',
      end: '2026-01-31T23:59',
    });

    expect(apiServiceMock.getCandles).toHaveBeenCalledWith('binance-usdm-btcusdt-202601', {
      instrumentId: 'BTCUSDT-PERP',
      timeframe: '1m',
      start: '2026-01-31T23:00:00Z',
      end: '2026-01-31T23:59:00Z',
    });
  });

  it('resets candle range and reloads latest candles when range is cleared', () => {
    fixture.detectChanges();
    component.selectDataset(sampleDatasets[0]);
    apiServiceMock.getCandles.mockClear();

    component.onCandleRangeApply({
      start: '2026-01-31T23:00',
      end: '2026-01-31T23:59',
    });
    expect(apiServiceMock.getCandles).toHaveBeenCalledWith('binance-usdm-btcusdt-202601', {
      instrumentId: 'BTCUSDT-PERP',
      timeframe: '1m',
      start: '2026-01-31T23:00:00Z',
      end: '2026-01-31T23:59:00Z',
    });

    apiServiceMock.getCandles.mockClear();

    component.onCandleRangeApply({
      start: '',
      end: '',
    });
    expect(component.candleRangeStart()).toBe('');
    expect(component.candleRangeEnd()).toBe('');
    expect(apiServiceMock.getCandles).toHaveBeenCalledWith('binance-usdm-btcusdt-202601', {
      instrumentId: 'BTCUSDT-PERP',
      timeframe: '1m',
    });
  });

  it('preserves stale datasets and exposes error on failed refresh without fake rows', () => {
    fixture.detectChanges();
    expect(component.datasets().length).toBe(2);

    apiServiceMock.getDatasets.mockReturnValueOnce(
      throwError(() => ({
        error: { errorCode: 'SERVICE_UNAVAILABLE', errorMessage: 'Quant service down' },
      })),
    );

    component.loadDatasets();

    expect(component.loading()).toBe(false);
    expect(component.error()).toBe('Quant service down');
    expect(component.errorCode()).toBe('SERVICE_UNAVAILABLE');
    // Datasets should NOT be cleared on failure
    expect(component.datasets().length).toBe(2);

    fixture.detectChanges();
    const compiled = fixture.nativeElement as HTMLElement;
    const alertBanner = compiled.querySelector('.inline-error-banner');
    expect(alertBanner).toBeTruthy();
    expect(alertBanner?.getAttribute('role')).toBe('alert');
    expect(alertBanner?.getAttribute('aria-live')).toBe('assertive');
  });

  it('opens delete dialog and incremental job dialog on actions', () => {
    fixture.detectChanges();
    component.openDeleteDialog(sampleDatasets[0]);
    expect(component.deleteDialogOpen()).toBe(true);
    expect(component.datasetToDelete()).toBe(sampleDatasets[0]);

    component.openSyncDialog(sampleDatasets[0]);
    expect(component.jobDialogOpen()).toBe(true);
    expect(component.jobDialogMode()).toBe('INCREMENTAL');
    expect(component.jobBaseDataset()).toBe(sampleDatasets[0]);
  });
});
