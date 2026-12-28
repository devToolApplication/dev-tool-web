import { firstValueFrom } from 'rxjs';
import { describe, expect, it } from 'vitest';
import { TestBed } from '@angular/core/testing';
import { environment } from '../../../../enviroment/environment';
import { envelope, setupHttp } from '../../trade-bot/testing/api-spec.helpers';
import { TranslationPipelineApiService } from './translation-pipeline-api.service';

const novelsBase = `${environment.apiUrl.novelTranslateUrl}/novels`;
const pipelinesBase = `${environment.apiUrl.novelTranslateUrl}/translation-pipelines`;

describe('TranslationPipelineApiService', () => {
  it('translate() POSTs to the chapter translate endpoint and returns pipelineId', async () => {
    const http = setupHttp();
    const api = TestBed.inject(TranslationPipelineApiService);
    const result = firstValueFrom(api.translate('n1', '000001'));
    const req = http.expectOne((r) => r.url === `${novelsBase}/n1/chapters/000001/translate` && r.method === 'POST');
    req.flush(envelope({ pipelineId: 'p1' }));
    expect(await result).toEqual({ pipelineId: 'p1' });
    http.verify();
  });

  it('retries a waiting chapter through the public waiting/retry endpoint', async () => {
    const http = setupHttp();
    const api = TestBed.inject(TranslationPipelineApiService);
    const result = firstValueFrom(api.retryWaiting('n 1', '000001'));
    const request = http.expectOne(
      (r) =>
        r.url === `${novelsBase}/n%201/chapters/000001/waiting/retry` && r.method === 'POST',
    );
    expect(request.request.body).toEqual({});
    request.flush(envelope({}));
    await result;
    http.verify();
  });

  it('stops a waiting chapter through the public waiting/stop endpoint', async () => {
    const http = setupHttp();
    const api = TestBed.inject(TranslationPipelineApiService);
    const result = firstValueFrom(api.stopWaiting('n1', '000001'));
    const request = http.expectOne(
      (r) => r.url === `${novelsBase}/n1/chapters/000001/waiting/stop` && r.method === 'POST',
    );
    expect(request.request.body).toEqual({});
    request.flush(envelope({}));
    await result;
    http.verify();
  });

  it('getStatus() GETs the pipeline status and maps jobs', async () => {
    const http = setupHttp();
    const api = TestBed.inject(TranslationPipelineApiService);
    const result = firstValueFrom(api.getStatus('p1'));
    const req = http.expectOne((r) => r.url === `${pipelinesBase}/p1`);
    req.flush(envelope({ pipelineId: 'p1', jobs: [{ workflow: 'TRANSLATE', status: 'RUNNING' }] }));
    expect(await result).toEqual({ pipelineId: 'p1', jobs: [{ workflow: 'TRANSLATE', status: 'RUNNING' }] });
    http.verify();
  });
});
