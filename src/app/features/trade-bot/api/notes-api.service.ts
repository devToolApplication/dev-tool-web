import { HttpClient } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { Observable, map } from 'rxjs';
import { environment } from '../../../../enviroment/environment';
import type { BaseResponse } from '@core/http/base-response.model';
import { unwrapData } from '@core/http/error-message';
import { toNote, toNotes } from '../models/thread/thread.mapper';
import type { Note } from '../models/thread/thread.model';

@Injectable({ providedIn: 'root' })
export class NotesApiService {
  private readonly http = inject(HttpClient);
  private url(code: string): string {
    return `${environment.apiUrl.tradeBotUrl}/setups/${encodeURIComponent(code)}/notes`;
  }

  listNotes(code: string): Observable<Note[]> {
    return this.http.get<BaseResponse<unknown>>(this.url(code), { params: { size: 100 } }).pipe(map((r) => toNotes(unwrapData(r))));
  }

  updateNote(code: string, id: string, conclusion: string): Observable<Note> {
    return this.http.patch<BaseResponse<never>>(`${this.url(code)}/${encodeURIComponent(id)}`, { conclusion }).pipe(map((r) => toNote(unwrapData(r))));
  }

  deleteNote(code: string, id: string): Observable<void> {
    return this.http.delete<BaseResponse<unknown>>(`${this.url(code)}/${encodeURIComponent(id)}`).pipe(map(() => undefined));
  }
}
