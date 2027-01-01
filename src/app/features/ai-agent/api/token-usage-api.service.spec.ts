import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { SKIP_UNAUTHORIZED_LOGOUT } from '@core/http/auth-context';
import { environment } from '../../../../enviroment/environment';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import type { TokenUsageReport } from '../models/token-usage.model';
import { TokenUsageApiService } from './token-usage-api.service';

const report: TokenUsageReport = { days: [], models: [], steps: [], providers: [], modelOptions: [], dataFrom: null };

describe('TokenUsageApiService', () => {
  let http: HttpTestingController;
  let service: TokenUsageApiService;

  beforeEach(() => {
    TestBed.configureTestingModule({ providers: [provideHttpClient(), provideHttpClientTesting()] });
    http = TestBed.inject(HttpTestingController);
    service = TestBed.inject(TokenUsageApiService);
  });

  afterEach(() => http.verify());

  it('unwraps BaseResponse and sends the selected query to the SDK admin endpoint', () => {
    let result: TokenUsageReport | undefined;
    service.report({ from: '2026-12-26', to: '2027-01-01', provider: 'codex', model: 'm1' }).subscribe((value) => (result = value));

    const request = http.expectOne(`${environment.apiUrl.aiSdkAdminUrl}/token-usage?from=2026-12-26&to=2027-01-01&provider=codex&model=m1`);
    expect(request.request.method).toBe('GET');
    expect(request.request.context.get(SKIP_UNAUTHORIZED_LOGOUT)).toBe(true);
    request.flush({ data: report });

    expect(result).toEqual(report);
  });
});
