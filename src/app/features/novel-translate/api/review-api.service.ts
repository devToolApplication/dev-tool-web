import { HttpClient } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { Observable, map } from 'rxjs';
import { environment } from '../../../../enviroment/environment';

const chapterUrl = (novelId: string, chapterId: string) =>
  `${environment.apiUrl.novelTranslateUrl}/novels/${encodeURIComponent(novelId)}/chapters/${encodeURIComponent(chapterId)}`;
const noteUrl = (novelId: string, chapterId: string, noteId: string) =>
  `${chapterUrl(novelId, chapterId)}/review-notes/${encodeURIComponent(noteId)}`;
const done = map(() => undefined);

export interface NewNote {
  readonly segmentId: string;
  readonly quote: string | null;
  readonly text: string;
  /** Biến ghi chú thành quy tắc cho cả truyện. */
  readonly applyToNovel?: boolean;
}

/** Ghi chú, gửi AI dịch lại và duyệt chương. */
@Injectable({ providedIn: 'root' })
export class ReviewApiService {
  private readonly http = inject(HttpClient);

  addNote(novelId: string, chapterId: string, note: NewNote): Observable<void> {
    return this.http.post(`${chapterUrl(novelId, chapterId)}/review-notes`, note).pipe(done);
  }

  updateNote(novelId: string, chapterId: string, noteId: string, text: string): Observable<void> {
    return this.http.patch(noteUrl(novelId, chapterId, noteId), { text }).pipe(done);
  }

  deleteNote(novelId: string, chapterId: string, noteId: string): Observable<void> {
    return this.http.delete(noteUrl(novelId, chapterId, noteId)).pipe(done);
  }

  dismissNote(novelId: string, chapterId: string, noteId: string): Observable<void> {
    return this.http.post(`${noteUrl(novelId, chapterId, noteId)}/dismiss`, {}).pipe(done);
  }

  sendNotes(novelId: string, chapterId: string): Observable<void> {
    return this.http.post(`${chapterUrl(novelId, chapterId)}/actions/send-notes`, {}).pipe(done);
  }

  /** Bỏ việc đang chờ của chương ra khỏi hàng đợi. */
  unqueue(novelId: string, chapterId: string): Observable<void> {
    return this.http.delete(`${chapterUrl(novelId, chapterId)}/queue`).pipe(done);
  }

  /** Chạy tiếp các bước ghi nhớ còn lại, hoặc cả bốn khi đã xong. */
  resumeMemory(novelId: string, chapterId: string): Observable<void> {
    return this.http.post(`${chapterUrl(novelId, chapterId)}/memory`, {}).pipe(done);
  }

  approve(novelId: string, chapterId: string, draftJobId: string | null): Observable<void> {
    return this.http.post(`${chapterUrl(novelId, chapterId)}/actions/approve`, { draftJobId }).pipe(done);
  }
}
