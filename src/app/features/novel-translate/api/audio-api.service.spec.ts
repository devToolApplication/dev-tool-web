import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { environment } from '../../../../enviroment/environment';
import { AudioApiService } from './audio-api.service';

const BASE = environment.apiUrl.novelTranslateUrl;

describe('AudioApiService', () => {
  let http: HttpTestingController;
  let api: AudioApiService;

  beforeEach(() => {
    TestBed.configureTestingModule({ providers: [provideHttpClient(), provideHttpClientTesting()] });
    http = TestBed.inject(HttpTestingController);
    api = TestBed.inject(AudioApiService);
  });
  afterEach(() => http.verify());

  it('settings: chưa cài thì null, có thì điền phần BE bỏ trống', () => {
    const seen: unknown[] = [];
    api.settings('n 1').subscribe((value) => seen.push(value));
    http.expectOne(`${BASE}/novels/n%201/audio-settings`).flush({ data: {} });
    api.settings('n1').subscribe((value) => seen.push(value));
    http.expectOne(`${BASE}/novels/n1/audio-settings`).flush({ data: { settings: { llmType: 'v', mode: 'SINGLE', narratorVoice: 'A' } } });
    expect(seen).toEqual([null, { llmType: 'v', mode: 'SINGLE', narratorVoice: 'A', dialogueVoice: null, characterVoices: {} }]);
  });

  it('list, queue, cancel đúng đường dẫn và body', () => {
    let rows: unknown;
    api.list('n1').subscribe((value) => (rows = value));
    http.expectOne(`${BASE}/novels/n1/audio`).flush({ data: { items: [{ chapterId: '1', status: 'DONE', fileId: 'f', stale: false }] } });
    expect(rows).toEqual([{ chapterId: '1', status: 'DONE', fileId: 'f', stale: false }]);

    api.queue('n1', ['1']).subscribe();
    const queue = http.expectOne(`${BASE}/novels/n1/audio`);
    expect([queue.request.method, queue.request.body]).toEqual(['POST', { chapterIds: ['1'] }]);
    queue.flush({ data: { queued: ['1'], skipped: [] } });

    api.cancel('n1', ['1']).subscribe();
    const cancel = http.expectOne(`${BASE}/novels/n1/audio/cancel`);
    expect(cancel.request.body).toEqual({ chapterIds: ['1'] });
    cancel.flush({ data: { cancelled: ['1'], running: [] } });
  });

  it('download: tải blob từ file-mcrs (interceptor gắn token)', () => {
    api.download('f 1').subscribe();
    const request = http.expectOne(`${environment.apiUrl.fileServiceUrl}/download/f%201`);
    expect(request.request.responseType).toBe('blob');
    request.flush(new Blob(['x']));
  });
});
