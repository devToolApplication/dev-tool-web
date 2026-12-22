import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { describe, expect, it } from 'vitest';
import { environment } from '../../../../enviroment/environment';
import type { Page } from '@core/http/base-response.model';
import type { ChapterStatusRow, StateCounts } from '../models/novel.model';
import { ChapterStatusApiService } from './chapter-status-api.service';

const URL = `${environment.apiUrl.novelTranslateUrl}/novels/n1/chapter-status`;

describe('ChapterStatusApiService', () => {
  it('asks for one page of one state and maps the rows and counts', () => {
    TestBed.configureTestingModule({ providers: [provideHttpClient(), provideHttpClientTesting()] });
    let page: Page<ChapterStatusRow, StateCounts> | undefined;
    TestBed.inject(ChapterStatusApiService)
      .list('n1', 2, 50, 'NEEDS_REVIEW')
      .subscribe((p) => (page = p));

    const request = TestBed.inject(HttpTestingController).expectOne((r) => r.url === URL);
    expect(request.request.params.toString()).toBe('page=2&size=50&status=NEEDS_REVIEW');
    request.flush({
      data: {
        data: [{ chapterId: '000001', title: 'C1', position: 1, segmentCount: 3, state: 'NEEDS_REVIEW', reason: 'QA_FAIL', issueCount: 2, hasTranslation: true, step: 'EDIT' }],
        metadata: { pageNumber: 2, pageSize: 50, totalElements: 101, totalPages: 3 },
        counts: { NEEDS_REVIEW: 101 },
      },
    });

    expect(page!.items[0]).toEqual({ chapterId: '000001', title: 'C1', position: 1, segmentCount: 3, state: 'NEEDS_REVIEW', reason: 'QA_FAIL', issueCount: 2, hasTranslation: true, step: 'EDIT' });
    expect([page!.page, page!.totalElements]).toEqual([2, 101]);
    expect(page!.counts).toEqual({ NOT_TRANSLATED: 0, TRANSLATING: 0, NEEDS_REVIEW: 101, QA_PASSED: 0, APPROVED: 0 });
  });
});
