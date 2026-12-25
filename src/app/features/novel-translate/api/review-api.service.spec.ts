import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import type { Observable } from 'rxjs';
import { describe, expect, it } from 'vitest';
import { environment } from '../../../../enviroment/environment';
import { ReviewApiService } from './review-api.service';

describe('ReviewApiService', () => {
  it('writes notes, sends them and approves the chapter', () => {
    TestBed.configureTestingModule({
      providers: [provideHttpClient(), provideHttpClientTesting()],
    });
    const api = TestBed.inject(ReviewApiService);
    const http = TestBed.inject(HttpTestingController);
    const base = `${environment.apiUrl.novelTranslateUrl}/novels/n1/chapters/a%20b`;
    const expect_ = (method: string, path: string, body: unknown) => {
      const request = http.expectOne(`${base}/${path}`);
      expect([request.request.method, request.request.body]).toEqual([method, body]);
      request.flush({ data: {} });
    };

    api.addNote('n1', 'a b', { segmentId: 's1', quote: null, text: 'x' }).subscribe();
    expect_('POST', 'review-notes', { segmentId: 's1', quote: null, text: 'x' });
    api.updateNote('n1', 'a b', 'k', 'y').subscribe();
    expect_('PATCH', 'review-notes/k', { text: 'y' });
    api.deleteNote('n1', 'a b', 'k').subscribe();
    expect_('DELETE', 'review-notes/k', null);
    api.sendNotes('n1', 'a b').subscribe();
    expect_('POST', 'actions/send-notes', {});
    api.approve('n1', 'a b', 'd1').subscribe();
    expect_('POST', 'actions/approve', { draftJobId: 'd1' });
  });

  it('dismisses a finished note through the chapter-scoped endpoint', () => {
    TestBed.configureTestingModule({
      providers: [provideHttpClient(), provideHttpClientTesting()],
    });
    const api = TestBed.inject(ReviewApiService);
    const http = TestBed.inject(HttpTestingController);
    const dismissNote = (
      api as unknown as {
        dismissNote?: (novelId: string, chapterId: string, noteId: string) => Observable<void>;
      }
    ).dismissNote;

    expect(dismissNote).toBeTypeOf('function');
    if (!dismissNote) return;

    dismissNote.call(api, 'n1', 'a b', 'k').subscribe();
    const request = http.expectOne(
      `${environment.apiUrl.novelTranslateUrl}/novels/n1/chapters/a%20b/review-notes/k/dismiss`,
    );
    expect([request.request.method, request.request.body]).toEqual(['POST', {}]);
    request.flush({ data: {} });
    http.verify();
  });
});
