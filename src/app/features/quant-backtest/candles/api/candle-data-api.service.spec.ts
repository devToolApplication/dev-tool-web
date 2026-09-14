import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { describe, beforeEach, afterEach, it, expect } from 'vitest';
import { CandleApiError, CandleDataApiService } from './candle-data-api.service';
import type {
  CandleDataEnvelopeDto,
  CreateBackfillJobRequestDto,
  CreateIncrementalJobRequestDto,
  DatasetDataEnvelopeDto,
  DatasetJobDetailDto,
} from '../models/candle-data.model';

describe('CandleDataApiService', () => {
  let service: CandleDataApiService;
  let httpMock: HttpTestingController;

  beforeEach(() => {
    TestBed.configureTestingModule({
      providers: [provideHttpClient(), provideHttpClientTesting()],
    });
    service = TestBed.inject(CandleDataApiService);
    httpMock = TestBed.inject(HttpTestingController);
  });

  afterEach(() => {
    httpMock.verify();
  });

  it('uses Quant URL for GET /api/v1/datasets and does not attach X-Service-Token', () => {
    let result: DatasetDataEnvelopeDto | undefined;
    service.getDatasets({ provider: 'BINANCE' }).subscribe((data) => (result = data));

    const req = httpMock.expectOne((r) => r.url.endsWith('/api/v1/datasets'));
    expect(req.request.url).toMatch(
      /^http:\/\/localhost:8000\/api\/v1\/datasets|^https:\/\/.*\/quant-backtest\/api\/v1\/datasets/,
    );
    expect(req.request.method).toBe('GET');
    expect(req.request.headers.has('X-Service-Token')).toBe(false);
    expect(req.request.params.get('provider')).toBe('BINANCE');
    expect(req.request.params.has('status')).toBe(false);

    req.flush({
      traceId: 'tr-1',
      path: '/api/v1/datasets',
      status: 200,
      errorCode: null,
      errorMessage: null,
      data: {
        items: [
          {
            datasetVersion: 'ds-v1',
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
        ],
        metadata: {
          nextCursor: null,
          hasMore: false,
          direction: 'after',
          limit: 50,
        },
      },
    });

    expect(result?.items.length).toBe(1);
    expect(result?.items[0].marketType).toBe('USD_M_FUTURES');
    expect(result?.items[0].assetClass).toBe('CRYPTO');
  });

  it('serializes repeated status query parameters correctly with OR semantics', () => {
    service.getDatasets({ status: ['READY', 'FAILED'] }).subscribe();

    const req = httpMock.expectOne((r) => r.url.endsWith('/api/v1/datasets'));
    const statusParams = req.request.params.getAll('status');
    expect(statusParams).toEqual(['READY', 'FAILED']);
    req.flush({
      traceId: 'tr-2',
      path: '/api/v1/datasets',
      status: 200,
      errorCode: null,
      errorMessage: null,
      data: {
        items: [],
        metadata: { nextCursor: null, hasMore: false, direction: 'after', limit: 50 },
      },
    });
  });

  it('uses Quant URL for GET /api/v1/datasets/{datasetVersion}/candles and sends limit=500 without range params', () => {
    let result: CandleDataEnvelopeDto | undefined;
    service
      .getCandles('ds-v1', {
        instrumentId: 'BTCUSDT-PERP',
        timeframe: '1m',
      })
      .subscribe((data) => (result = data));

    const req = httpMock.expectOne((r) => r.url.includes('/api/v1/datasets/ds-v1/candles'));
    expect(req.request.method).toBe('GET');
    expect(req.request.headers.has('X-Service-Token')).toBe(false);
    expect(req.request.params.get('instrumentId')).toBe('BTCUSDT-PERP');
    expect(req.request.params.get('timeframe')).toBe('1m');
    expect(req.request.params.get('limit')).toBe('500');
    expect(req.request.params.has('start')).toBe(false);
    expect(req.request.params.has('end')).toBe(false);

    req.flush({
      traceId: 'tr-3',
      path: '/api/v1/datasets/ds-v1/candles',
      status: 200,
      errorCode: null,
      errorMessage: null,
      data: {
        items: [
          {
            timestamp: '2026-01-31T23:58:00Z',
            instrumentId: 'BTCUSDT-PERP',
            open: '42000.10000000',
            high: '42010.20000000',
            low: '41990.00000000',
            close: '42005.50000000',
            volume: '12.34000000',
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
      },
    });

    expect(result?.items.length).toBe(1);
    expect(result?.items[0].open).toBe('42000.10000000');
  });

  it('uses Quant URL for GET /api/v1/datasets/{datasetVersion}/candles with start and end date range params', () => {
    let result: CandleDataEnvelopeDto | undefined;
    service
      .getCandles('ds-v1', {
        instrumentId: 'BTCUSDT-PERP',
        timeframe: '1m',
        start: '2026-01-31T23:00:00Z',
        end: '2026-01-31T23:59:00Z',
      })
      .subscribe((data) => (result = data));

    const req = httpMock.expectOne((r) => r.url.includes('/api/v1/datasets/ds-v1/candles'));
    expect(req.request.method).toBe('GET');
    expect(req.request.headers.has('X-Service-Token')).toBe(false);
    expect(req.request.params.get('instrumentId')).toBe('BTCUSDT-PERP');
    expect(req.request.params.get('timeframe')).toBe('1m');
    expect(req.request.params.get('start')).toBe('2026-01-31T23:00:00Z');
    expect(req.request.params.get('end')).toBe('2026-01-31T23:59:00Z');
    expect(req.request.params.has('limit')).toBe(false);

    req.flush({
      traceId: 'tr-range',
      path: '/api/v1/datasets/ds-v1/candles',
      status: 200,
      errorCode: null,
      errorMessage: null,
      data: {
        items: [
          {
            timestamp: '2026-01-31T23:00:00Z',
            instrumentId: 'BTCUSDT-PERP',
            open: '42000.00000000',
            high: '42050.00000000',
            low: '41980.00000000',
            close: '42010.00000000',
            volume: '15.00000000',
          },
        ],
        metadata: {
          nextCursor: null,
          previousCursor: null,
          hasMore: false,
          direction: 'after',
          limit: 500,
          range: { start: '2026-01-31T23:00:00Z', end: '2026-01-31T23:59:00Z', inclusive: true },
        },
      },
    });

    expect(result?.items.length).toBe(1);
    expect(result?.items[0].timestamp).toBe('2026-01-31T23:00:00Z');
  });

  it('uses Quant URL for DELETE /api/v1/datasets/{datasetVersion}', () => {
    service.deleteDataset('ds-to-delete').subscribe();

    const req = httpMock.expectOne((r) => r.url.endsWith('/api/v1/datasets/ds-to-delete'));
    expect(req.request.method).toBe('DELETE');
    expect(req.request.headers.has('X-Service-Token')).toBe(false);

    req.flush(null, { status: 204, statusText: 'No Content' });
  });

  it('uses Job Service URL for POST dataset-jobs with Idempotency-Key', () => {
    const payload: CreateBackfillJobRequestDto = {
      mode: 'BACKFILL',
      provider: 'BINANCE',
      marketType: 'USD_M_FUTURES',
      instrumentIds: ['BTCUSDT-PERP'],
      start: '2026-01-01T00:00:00Z',
      end: '2026-01-31T23:59:00Z',
    };

    service.createDatasetJob(payload, 'idemp-key-123').subscribe();

    const req = httpMock.expectOne((r) => r.url.endsWith('/quant-backtest/dataset-jobs'));
    expect(req.request.method).toBe('POST');
    expect(req.request.headers.get('Idempotency-Key')).toBe('idemp-key-123');
    expect(req.request.headers.has('X-Service-Token')).toBe(false);
    expect(req.request.body).toEqual(payload);

    req.flush({
      traceId: 'tr-4',
      path: '/v1/quant-backtest/dataset-jobs',
      status: 201,
      errorCode: null,
      errorMessage: null,
      data: {
        jobRunId: 'job-run-123',
        jobConfigCode: 'cfg-123',
        status: 'STARTED',
      },
    });
  });

  it('uses Job Service URL for GET dataset-jobs/{jobRunId}', () => {
    let detail: DatasetJobDetailDto | undefined;
    service.getDatasetJob('job-run-123').subscribe((d) => (detail = d));

    const req = httpMock.expectOne((r) =>
      r.url.endsWith('/quant-backtest/dataset-jobs/job-run-123'),
    );
    expect(req.request.method).toBe('GET');
    expect(req.request.headers.has('X-Service-Token')).toBe(false);

    req.flush({
      traceId: 'tr-5',
      path: '/v1/quant-backtest/dataset-jobs/job-run-123',
      status: 200,
      errorCode: null,
      errorMessage: null,
      data: {
        jobRunId: 'job-run-123',
        jobConfigCode: 'cfg-123',
        status: 'FAILED',
        terminalResult: null,
        downstreamError: {
          code: 'INVALID_DATE_RANGE',
          message: 'Start must not be after end',
        },
      },
    });

    expect(detail?.status).toBe('FAILED');
    expect(detail?.downstreamError?.code).toBe('INVALID_DATE_RANGE');
  });

  it('throws CandleApiError preserving backend error envelope with no fallback data', () => {
    let capturedError: CandleApiError | undefined;
    service.getDatasets().subscribe({
      error: (err) => (capturedError = err),
    });

    const req = httpMock.expectOne((r) => r.url.endsWith('/api/v1/datasets'));
    req.flush({
      traceId: 'tr-err',
      path: '/api/v1/datasets',
      status: 400,
      errorCode: 'INVALID_QUERY',
      errorMessage: 'Invalid query parameters provided',
      data: null,
    });

    expect(capturedError).toBeInstanceOf(CandleApiError);
    expect(capturedError?.code).toBe('INVALID_QUERY');
    expect(capturedError?.message).toBe('Invalid query parameters provided');
  });
});
