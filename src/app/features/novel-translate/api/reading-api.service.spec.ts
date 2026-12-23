import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { describe, expect, it } from 'vitest';
import { environment } from '../../../../enviroment/environment';
import type { ChapterReading } from '../models/reading.model';
import { ReadingApiService } from './reading-api.service';

describe('ReadingApiService', () => {
  it('loads a chapter and maps missing fields to empty ones', () => {
    TestBed.configureTestingModule({ providers: [provideHttpClient(), provideHttpClientTesting()] });
    let reading: ChapterReading | undefined;
    TestBed.inject(ReadingApiService)
      .get('n1', 'a.html')
      .subscribe((r) => (reading = r));

    TestBed.inject(HttpTestingController)
      .expectOne(`${environment.apiUrl.novelTranslateUrl}/novels/n1/chapters/a.html/reading`)
      .flush({
        data: {
          chapterId: 'a.html',
          title: 'C',
          state: 'QA_PASSED',
          reviewed: true,
          prevChapterId: null,
          nextChapterId: 'b.html',
          segments: [{ id: 's1', source: '甲', translated: null, issues: [{ severity: 'MINOR', note: 'x' }] }],
          running: true,
          draftJobId: 'd1',
          notes: [{ id: 'k', segmentId: 's1', quote: null, text: 't', author: 'me', status: 'SENT', followed: false, qaComment: 'chưa' }],
          approval: { approvedBy: 'me', approvedAt: '2026-12-22T00:00:00Z', memory: 'FAILED' },
          memory: [{ step: 'CONTEXT', status: 'DONE' }],
        },
      });

    expect(reading).toEqual({
      chapterId: 'a.html',
      title: 'C',
      state: 'QA_PASSED',
      reviewed: true,
      prevChapterId: null,
      nextChapterId: 'b.html',
      segments: [{ id: 's1', source: '甲', translated: null, issues: [{ severity: 'MINOR', note: 'x' }] }],
      otherIssues: [],
      running: true,
      draftJobId: 'd1',
      notes: [{ id: 'k', segmentId: 's1', quote: null, text: 't', author: 'me', status: 'SENT', followed: false, qaComment: 'chưa' }],
      approval: { approvedBy: 'me', approvedAt: '2026-12-22T00:00:00Z', memory: 'FAILED' },
      memory: [{ step: 'CONTEXT', status: 'DONE' }],
    });
  });
});
