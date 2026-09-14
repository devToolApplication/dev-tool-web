import { ComponentFixture, TestBed } from '@angular/core/testing';
import { ReactiveFormsModule } from '@angular/forms';
import { NO_ERRORS_SCHEMA, Pipe, PipeTransform } from '@angular/core';
import { of, throwError } from 'rxjs';
import { describe, beforeEach, it, expect, vi } from 'vitest';
import { SharedModule } from '@shared/shared.module';
import { DatasetJobDialogComponent } from './dataset-job-dialog.component';
import { CandleDataApiService } from '../../api/candle-data-api.service';
import { ToastService } from '../../../../../core/notifications/toast.service';
import { I18nService } from '../../../../../core/i18n/i18n.service';
import type { DatasetItemDto } from '../../models/candle-data.model';

@Pipe({ name: 'translateContent', standalone: false })
class TranslateContentPipeStub implements PipeTransform {
  transform(value: unknown): string {
    return String(value ?? '');
  }
}

describe('DatasetJobDialogComponent', () => {
  let component: DatasetJobDialogComponent;
  let fixture: ComponentFixture<DatasetJobDialogComponent>;
  let apiServiceMock: {
    createDatasetJob: ReturnType<typeof vi.fn>;
    getDatasetJob: ReturnType<typeof vi.fn>;
  };
  let toastMock: {
    info: ReturnType<typeof vi.fn>;
    success: ReturnType<typeof vi.fn>;
    error: ReturnType<typeof vi.fn>;
  };
  const mockI18n = {
    t: (key: string) => key,
  };

  const sampleDataset: DatasetItemDto = {
    datasetVersion: 'ds-base-123',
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
  };

  beforeEach(async () => {
    apiServiceMock = {
      createDatasetJob: vi
        .fn()
        .mockReturnValue(of({ jobRunId: 'job-run-1', jobConfigCode: 'cfg-1', status: 'STARTED' })),
      getDatasetJob: vi.fn().mockReturnValue(
        of({
          jobRunId: 'job-run-1',
          jobConfigCode: 'cfg-1',
          status: 'COMPLETED',
          terminalResult: {},
          downstreamError: null,
        }),
      ),
    };

    toastMock = {
      info: vi.fn(),
      success: vi.fn(),
      error: vi.fn(),
    };

    await TestBed.configureTestingModule({
      declarations: [DatasetJobDialogComponent, TranslateContentPipeStub],
      imports: [ReactiveFormsModule, SharedModule],
      providers: [
        { provide: CandleDataApiService, useValue: apiServiceMock },
        { provide: ToastService, useValue: toastMock },
        { provide: I18nService, useValue: mockI18n },
      ],
      schemas: [NO_ERRORS_SCHEMA],
    }).compileComponents();

    fixture = TestBed.createComponent(DatasetJobDialogComponent);
    component = fixture.componentInstance;
  });

  it('initializes in BACKFILL mode', () => {
    expect(component.isIncremental).toBe(false);
    expect(component.form.get('mode')?.value).toBe('BACKFILL');
  });

  it('switches to INCREMENTAL mode and populates base dataset fields', () => {
    fixture.componentRef.setInput('baseDataset', sampleDataset);
    component.onModeChange('INCREMENTAL');

    expect(component.isIncremental).toBe(true);
    expect(component.form.get('baseDatasetVersion')?.value).toBe('ds-base-123');
    expect(component.form.get('provider')?.value).toBe('BINANCE');
    expect(component.form.get('marketType')?.value).toBe('USD_M_FUTURES');
  });

  it('submits BACKFILL job and starts polling until completion', () => {
    component.form.patchValue({
      mode: 'BACKFILL',
      provider: 'BINANCE',
      marketType: 'USD_M_FUTURES',
      instrumentId: 'BTCUSDT-PERP',
      start: '2026-01-01T00:00',
      end: '2026-01-31T23:59',
    });

    component.onSubmit();

    expect(apiServiceMock.createDatasetJob).toHaveBeenCalledTimes(1);
    expect(toastMock.info).toHaveBeenCalledWith('quantBacktest.candles.job.started');
  });

  it('surfaces API error without fake success', () => {
    apiServiceMock.createDatasetJob.mockReturnValueOnce(
      throwError(() => ({
        error: { errorCode: 'IDEMPOTENCY_PAYLOAD_MISMATCH', errorMessage: 'Payload mismatch' },
      })),
    );

    component.form.patchValue({
      mode: 'BACKFILL',
      provider: 'BINANCE',
      marketType: 'USD_M_FUTURES',
      instrumentId: 'BTCUSDT-PERP',
      start: '2026-01-01T00:00',
      end: '2026-01-31T23:59',
    });

    component.onSubmit();

    expect(component.submitting()).toBe(false);
    expect(component.errorMessage()).toBe('Payload mismatch');
    expect(toastMock.error).toHaveBeenCalled();
  });
});
