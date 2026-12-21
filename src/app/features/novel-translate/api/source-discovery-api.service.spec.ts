import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { firstValueFrom, of } from 'rxjs';
import { describe, expect, it, vi } from 'vitest';
import { TestBed } from '@angular/core/testing';
import { environment } from '../../../../enviroment/environment';
import { envelope, setupHttp } from '../../trade-bot/testing/api-spec.helpers';
import { NovelsApiService } from './novels-api.service';
import { SourceDiscoveryApiService } from './source-discovery-api.service';

const base = `${environment.apiUrl.novelTranslateUrl}/source/piaotia`;
const novelsBase = `${environment.apiUrl.novelTranslateUrl}/novels`;

const row = (overrides: Partial<Record<string, unknown>> = {}) => ({
  originalTitle: '万古第一神',
  translatedTitle: 'T',
  author: 'A',
  bookPath: '10/10527',
  latestChapterTitle: 'c',
  wordCount: '1K',
  updatedAt: '26-01-01',
  status: 'ongoing',
  ...overrides,
});

describe('SourceDiscoveryApiService', () => {
  it('search() GETs with type/keyword/page and maps rows', async () => {
    const http = setupHttp();
    const api = TestBed.inject(SourceDiscoveryApiService);
    const result = firstValueFrom(api.search('title', '万古', 1));
    const req = http.expectOne(
      (r) => r.url === `${base}/search` && r.urlWithParams.includes('type=title') && r.urlWithParams.includes('keyword=%E4%B8%87%E5%8F%A4'),
    );
    req.flush(envelope([row()]));
    const rows = await result;
    expect(rows[0].bookPath).toBe('10/10527');
    http.verify();
  });

  it('browse() GETs with only the given params', async () => {
    const http = setupHttp();
    const api = TestBed.inject(SourceDiscoveryApiService);
    const result = firstValueFrom(api.browse({ status: 'completed', page: 2 }));
    const req = http.expectOne(
      (r) => r.url === `${base}/browse` && r.urlWithParams.includes('status=completed') && r.urlWithParams.includes('page=2') && !r.urlWithParams.includes('genre') && !r.urlWithParams.includes('sort'),
    );
    req.flush(envelope([row({ status: 'completed' })]));
    const rows = await result;
    expect(rows[0].status).toBe('completed');
    http.verify();
  });

  it('attach() POSTs directly to the given novel when novelId is provided', async () => {
    const http = setupHttp();
    const api = TestBed.inject(SourceDiscoveryApiService);
    const result = firstValueFrom(api.attach('n1', { bookPath: '10/10527', originalTitle: '万古第一神', translatedTitle: 'T' }));
    const req = http.expectOne((r) => r.url === `${novelsBase}/n1/source` && r.method === 'POST');
    req.flush(envelope({ provider: 'piaotia', bookPath: '10/10527', originalTitle: '万古第一神' }));
    const out = await result;
    expect(out.novelId).toBe('n1');
    http.verify();
  });

  it('attach() creates a novel first when novelId is null, then attaches the source to it', async () => {
    TestBed.configureTestingModule({
      providers: [
        provideHttpClient(),
        provideHttpClientTesting(),
        { provide: NovelsApiService, useValue: { create: vi.fn().mockReturnValue(of({ id: 'n1', title: 'T', sourceLanguage: 'zh-CN', targetLanguage: 'vi', genre: '', chapterCount: 0, rightsStatus: 'UNKNOWN' })) } },
      ],
    });
    const http = TestBed.inject(HttpTestingController);
    const api = TestBed.inject(SourceDiscoveryApiService);
    const result = firstValueFrom(api.attach(null, { bookPath: '10/10527', originalTitle: '万古第一神', translatedTitle: 'T' }));
    const req = http.expectOne((r) => r.url === `${novelsBase}/n1/source` && r.method === 'POST');
    req.flush(envelope({ provider: 'piaotia', bookPath: '10/10527', originalTitle: '万古第一神' }));
    const out = await result;
    expect(out.novelId).toBe('n1');
    http.verify();
  });
});
