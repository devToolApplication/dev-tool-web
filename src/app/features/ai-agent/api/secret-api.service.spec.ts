import { TestBed } from '@angular/core/testing';
import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { firstValueFrom } from 'rxjs';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { environment } from '../../../../enviroment/environment';
import { SecretApiService } from './secret-api.service';

const root = () => environment.apiUrl.adminAiGenerator;

describe('SecretApiService', () => {
  let api: SecretApiService;
  let http: HttpTestingController;

  beforeEach(() => {
    TestBed.configureTestingModule({ providers: [provideHttpClient(), provideHttpClientTesting()] });
    api = TestBed.inject(SecretApiService);
    http = TestBed.inject(HttpTestingController);
  });
  afterEach(() => http.verify());

  it('search gửi page, size và bộ lọc khác rỗng', async () => {
    const result = firstValueFrom(
      api.search({ page: 2, size: 20, category: 'GOOGLE_TTS', keyword: '', enabled: undefined }),
    );
    const request = http.expectOne((entry) => entry.url === `${root()}/ai-agent-secrets`);
    expect(request.request.params.toString()).toBe('page=2&size=20&category=GOOGLE_TTS');
    request.flush({ data: { data: [], metadata: { currentPage: 2, size: 20, totalElements: 0 } } });
    await expect(result).resolves.toMatchObject({ page: 2, size: 20, items: [] });
  });

  it('lấy danh mục và trạng thái key TTS', async () => {
    const categories = firstValueFrom(api.categories());
    const keys = firstValueFrom(api.ttsKeys());
    http.expectOne(`${root()}/ai-agent-secrets/categories`).flush({ data: ['GOOGLE_TTS'] });
    http.expectOne(`${root()}/tts-keys`).flush({ data: [{ id: 'key-1', used: 2, limit: 10, status: 'READY', resetAt: '2026-12-26T08:00:00Z' }] });
    await expect(categories).resolves.toEqual(['GOOGLE_TTS']);
    await expect(keys).resolves.toMatchObject([{ id: 'key-1', used: 2 }]);
  });
});
