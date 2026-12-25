import { HttpClient } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { Observable, map } from 'rxjs';
import { environment } from '../../../../enviroment/environment';
import type { BaseResponse } from '@core/http/base-response.model';
import { unwrapData } from '@core/http/error-message';
import type { StyleAuthor, StyleChangeDraft, StyleItem, StyleItemDraft } from '../models/style.model';

export type ContextAuthor = StyleAuthor;

export interface StyleSample {
  readonly segmentId: string;
  readonly source: string;
  readonly current?: string;
  readonly translation: string;
}
export interface StyleSuggestion {
  readonly translatedChapters: number;
  readonly id?: string;
  readonly status?: 'RUNNING' | 'READY' | 'FAILED';
  readonly guide?: string;
  readonly items?: readonly StyleItemDraft[];
  readonly samples?: readonly StyleSample[];
  readonly error?: string;
}
export interface StyleApplication {
  readonly guide: string;
  readonly items: readonly StyleItemDraft[];
  readonly samples: readonly { readonly source: string; readonly translation: string }[];
}

const base = (novelId: string) => `${environment.apiUrl.novelTranslateUrl}/novels/${encodeURIComponent(novelId)}/style-guide`;

@Injectable({ providedIn: 'root' })
export class StyleGuideApiService {
  private readonly http = inject(HttpClient);

  get(novelId: string): Observable<StyleItem[]> {
    return this.http.get<BaseResponse<{ items: StyleItem[] }>>(base(novelId)).pipe(map((r) => unwrapData(r).items));
  }

  add(novelId: string, input: StyleItemDraft): Observable<void> {
    return this.http.post(`${base(novelId)}/items`, input).pipe(map(() => undefined));
  }

  edit(novelId: string, id: string, input: StyleItemDraft): Observable<void> {
    return this.http.put(`${base(novelId)}/items/${encodeURIComponent(id)}`, input).pipe(map(() => undefined));
  }

  remove(novelId: string, id: string): Observable<void> {
    return this.http.delete(`${base(novelId)}/items/${encodeURIComponent(id)}`).pipe(map(() => undefined));
  }

  addChange(novelId: string, id: string, input: StyleChangeDraft): Observable<void> {
    return this.http.post(`${base(novelId)}/items/${encodeURIComponent(id)}/changes`, input).pipe(map(() => undefined));
  }

  removeChange(novelId: string, id: string, changeId: string): Observable<void> {
    return this.http.delete(`${base(novelId)}/items/${encodeURIComponent(id)}/changes/${encodeURIComponent(changeId)}`).pipe(map(() => undefined));
  }

  /** The voice a person has applied to the novel. */
  voice(novelId: string): Observable<{ readonly guide?: string }> {
    return this.http.get<BaseResponse<{ guide?: string }>>(base(novelId)).pipe(map((r) => unwrapData(r)));
  }

  suggestion(novelId: string): Observable<StyleSuggestion> {
    return this.http.get<BaseResponse<StyleSuggestion>>(`${base(novelId)}/suggestion`).pipe(map((r) => unwrapData(r)));
  }

  suggest(novelId: string, feedback: string): Observable<void> {
    return this.http.post(`${base(novelId)}/suggestion`, feedback ? { feedback } : {}).pipe(map(() => undefined));
  }

  apply(novelId: string, input: StyleApplication): Observable<void> {
    return this.http.post(`${base(novelId)}/suggestion/apply`, input).pipe(map(() => undefined));
  }
}
