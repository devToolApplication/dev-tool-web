import { firstValueFrom } from 'rxjs';
import { describe, expect, it } from 'vitest';
import { TestBed } from '@angular/core/testing';
import { environment } from '../../../../enviroment/environment';
import { envelope, setupHttp } from '../../trade-bot/testing/api-spec.helpers';
import type { ChapterRow, NovelRow } from '../models/novel.model';
import { NovelsApiService } from './novels-api.service';

const base = `${environment.apiUrl.novelTranslateUrl}/novels`;

describe('NovelsApiService', () => {
  it('list() GETs the novels base url and maps rows', async () => {
    const http = setupHttp();
    const api = TestBed.inject(NovelsApiService);
    const result = firstValueFrom(api.list());
    const req = http.expectOne((r) => r.url === base);
    req.flush(
      envelope([
        { id: 'n1', title: 'T', sourceLanguage: 'zh-CN', targetLanguage: 'vi', genre: 'scifi', chapterCount: 2, rights: { status: 'UNKNOWN' } },
      ]),
    );
    const rows = (await result) as NovelRow[];
    expect(rows[0].id).toBe('n1');
    expect(rows[0].rightsStatus).toBe('UNKNOWN');
    expect(rows[0].sourceBookPath).toBeUndefined();
    http.verify();
  });

  it('list() maps source.bookPath to sourceBookPath when the novel is tracked', async () => {
    const http = setupHttp();
    const api = TestBed.inject(NovelsApiService);
    const result = firstValueFrom(api.list());
    const req = http.expectOne((r) => r.url === base);
    req.flush(
      envelope([
        {
          id: 'n1',
          title: 'T',
          sourceLanguage: 'zh-CN',
          targetLanguage: 'vi',
          genre: 'scifi',
          chapterCount: 2,
          rights: { status: 'UNKNOWN' },
          source: { provider: 'piaotia', bookPath: '10/1' },
        },
      ]),
    );
    const rows = (await result) as NovelRow[];
    expect(rows[0].sourceBookPath).toBe('10/1');
    http.verify();
  });

  it('get() GETs the novel by id', async () => {
    const http = setupHttp();
    const api = TestBed.inject(NovelsApiService);
    const result = firstValueFrom(api.get('n1'));
    const req = http.expectOne((r) => r.url === `${base}/n1`);
    req.flush(envelope({ id: 'n1', title: 'T', sourceLanguage: 'zh-CN', targetLanguage: 'vi', genre: 'scifi', chapterCount: 2, rights: { status: 'UNKNOWN' } }));
    const row = (await result) as NovelRow;
    expect(row.id).toBe('n1');
    http.verify();
  });

  it('create() POSTs the novel body and maps the created row', async () => {
    const http = setupHttp();
    const api = TestBed.inject(NovelsApiService);
    const result = firstValueFrom(api.create({ title: 'T', sourceLanguage: 'zh-CN', targetLanguage: 'vi', genre: 'scifi' }));
    const req = http.expectOne((r) => r.url === base && r.method === 'POST');
    req.flush(envelope({ id: 'n1', title: 'T', sourceLanguage: 'zh-CN', targetLanguage: 'vi', genre: 'scifi', chapterCount: 0, rights: { status: 'UNKNOWN' } }));
    const row = (await result) as NovelRow;
    expect(row.id).toBe('n1');
    http.verify();
  });

  it('listChapters() GETs the chapters for a novel', async () => {
    const http = setupHttp();
    const api = TestBed.inject(NovelsApiService);
    const result = firstValueFrom(api.listChapters('n1'));
    const req = http.expectOne((r) => r.url === `${base}/n1/chapters`);
    req.flush(envelope([{ novelId: 'n1', chapterId: '000001', title: 'C1', segmentCount: 3 }]));
    const rows = (await result) as ChapterRow[];
    expect(rows[0].chapterId).toBe('000001');
    http.verify();
  });

  it('createChapter() POSTs the chapter body', async () => {
    const http = setupHttp();
    const api = TestBed.inject(NovelsApiService);
    const result = firstValueFrom(api.createChapter('n1', { title: 'C1', rawText: 'Hello.' }));
    const req = http.expectOne((r) => r.url === `${base}/n1/chapters` && r.method === 'POST');
    req.flush(envelope({ novelId: 'n1', chapterId: '000001', title: 'C1', segmentCount: 1 }));
    const row = (await result) as ChapterRow;
    expect(row.novelId).toBe('n1');
    expect(row.chapterId).toBe('000001');
    http.verify();
  });
});
