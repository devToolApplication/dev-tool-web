import { HttpClient, HttpHeaders, HttpParams } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { Observable } from 'rxjs';
import { map } from 'rxjs/operators';
import { environment } from '../../../../../enviroment/environment';
import type {
  CandleDataEnvelopeDto,
  CandleQueryParams,
  CreateDatasetJobRequestDto,
  CreateDatasetJobResponseDto,
  DatasetDataEnvelopeDto,
  DatasetJobDetailDto,
  DatasetQueryParams,
  QuantEnvelope,
} from '../models/candle-data.model';

// ponytail: direct HTTP client with typed envelopes; upgrade to SSE stream polling when streaming ingestion logs are introduced
@Injectable({ providedIn: 'root' })
export class CandleDataApiService {
  private readonly http = inject(HttpClient);
  private readonly quantBaseUrl =
    (environment.apiUrl as { quantServiceUrl?: string }).quantServiceUrl || 'http://localhost:8000';
  private readonly jobServiceBaseUrl = `${environment.apiUrl.jobSchedulerUrl}/quant-backtest`;

  getDatasets(params?: DatasetQueryParams): Observable<DatasetDataEnvelopeDto> {
    let httpParams = new HttpParams();

    if (params?.status && params.status.length > 0) {
      for (const status of params.status) {
        httpParams = httpParams.append('status', status);
      }
    }
    if (params?.marketType) {
      httpParams = httpParams.set('marketType', params.marketType);
    }
    if (params?.provider) {
      httpParams = httpParams.set('provider', params.provider);
    }
    if (params?.instrumentId) {
      httpParams = httpParams.set('instrumentId', params.instrumentId);
    }
    if (params?.cursor) {
      httpParams = httpParams.set('cursor', params.cursor);
    }
    if (params?.limit != null) {
      httpParams = httpParams.set('limit', params.limit.toString());
    }

    return this.http
      .get<QuantEnvelope<DatasetDataEnvelopeDto>>(`${this.quantBaseUrl}/api/v1/datasets`, {
        params: httpParams,
      })
      .pipe(map(unwrapQuantEnvelope));
  }

  getCandles(datasetVersion: string, params: CandleQueryParams): Observable<CandleDataEnvelopeDto> {
    let httpParams = new HttpParams()
      .set('instrumentId', params.instrumentId)
      .set('timeframe', params.timeframe);

    if (params.start) {
      httpParams = httpParams.set('start', params.start);
    }
    if (params.end) {
      httpParams = httpParams.set('end', params.end);
    }
    if (params.cursor) {
      httpParams = httpParams.set('cursor', params.cursor);
    }
    if (params.direction) {
      httpParams = httpParams.set('direction', params.direction);
    }
    if (params.limit != null) {
      httpParams = httpParams.set('limit', params.limit.toString());
    } else if (!params.start && !params.end && !params.cursor) {
      httpParams = httpParams.set('limit', '500');
    }

    return this.http
      .get<
        QuantEnvelope<CandleDataEnvelopeDto>
      >(`${this.quantBaseUrl}/api/v1/datasets/${encodeURIComponent(datasetVersion)}/candles`, { params: httpParams })
      .pipe(map(unwrapQuantEnvelope));
  }

  deleteDataset(datasetVersion: string): Observable<void> {
    return this.http.delete<void>(
      `${this.quantBaseUrl}/api/v1/datasets/${encodeURIComponent(datasetVersion)}`,
    );
  }

  createDatasetJob(
    request: CreateDatasetJobRequestDto,
    idempotencyKey: string,
  ): Observable<CreateDatasetJobResponseDto> {
    const headers = new HttpHeaders({
      'Idempotency-Key': idempotencyKey,
    });

    return this.http
      .post<
        QuantEnvelope<CreateDatasetJobResponseDto>
      >(`${this.jobServiceBaseUrl}/dataset-jobs`, request, { headers })
      .pipe(map(unwrapQuantEnvelope));
  }

  getDatasetJob(jobRunId: string): Observable<DatasetJobDetailDto> {
    return this.http
      .get<
        QuantEnvelope<DatasetJobDetailDto>
      >(`${this.jobServiceBaseUrl}/dataset-jobs/${encodeURIComponent(jobRunId)}`)
      .pipe(map(unwrapQuantEnvelope));
  }
}

export class CandleApiError extends Error {
  constructor(
    public readonly code: string | null,
    message: string,
    public readonly status?: number,
  ) {
    super(message);
    this.name = 'CandleApiError';
  }
}

function unwrapQuantEnvelope<T>(envelope: QuantEnvelope<T>): T {
  if (envelope.errorCode != null || envelope.errorMessage != null) {
    throw new CandleApiError(
      envelope.errorCode,
      envelope.errorMessage ?? 'quantBacktest.candles.api.errorReturned',
      envelope.status,
    );
  }
  if (envelope.data == null) {
    throw new CandleApiError(
      envelope.errorCode ?? 'MISSING_DATA',
      envelope.errorMessage ?? 'quantBacktest.candles.api.missingData',
      envelope.status,
    );
  }
  return envelope.data;
}

export function extractCandleApiError(error: unknown): { code: string | null; message: string } {
  if (error instanceof CandleApiError) {
    return { code: error.code, message: error.message };
  }
  if (error && typeof error === 'object') {
    const errObj = error as {
      error?: { errorCode?: string; errorMessage?: string; message?: string };
      message?: string;
      statusText?: string;
    };
    if (errObj.error?.errorCode || errObj.error?.errorMessage) {
      return {
        code: errObj.error.errorCode ?? null,
        message:
          errObj.error.errorMessage ??
          errObj.error.message ??
          'quantBacktest.candles.api.errorUnknown',
      };
    }
    if (errObj.message) {
      return { code: null, message: errObj.message };
    }
  }
  return { code: null, message: 'quantBacktest.candles.api.errorDefault' };
}
