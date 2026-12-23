import { HttpClient } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { Observable, map } from 'rxjs';
import { environment } from '../../../../enviroment/environment';
import type { BaseResponse } from '@core/http/base-response.model';
import { unwrapData } from '@core/http/error-message';

export const STYLE_FIELDS = ['hanViet', 'narratorAddress', 'innerVoice', 'systemMessage', 'units', 'tone'] as const;
export type StyleField = (typeof STYLE_FIELDS)[number];
export type ContextAuthor = 'AI' | 'PERSON';
export type StyleGuide = Partial<Record<StyleField, { readonly value: string; readonly by: ContextAuthor }>>;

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
  readonly styleGuide?: Partial<Record<StyleField, string>>;
  readonly samples?: readonly StyleSample[];
  readonly error?: string;
}
export interface StyleApplication {
  readonly guide: string;
  readonly styleGuide: Partial<Record<StyleField, string>>;
  readonly samples: readonly { readonly source: string; readonly translation: string }[];
}

const base = (novelId: string) => `${environment.apiUrl.novelTranslateUrl}/novels/${encodeURIComponent(novelId)}/style-guide`;

@Injectable({ providedIn: 'root' })
export class StyleGuideApiService {
  private readonly http = inject(HttpClient);

  get(novelId: string): Observable<StyleGuide> {
    return this.http.get<BaseResponse<{ fields?: StyleGuide }>>(base(novelId)).pipe(map((r) => unwrapData(r).fields ?? {}));
  }

  set(novelId: string, field: StyleField, value: string): Observable<void> {
    return this.http.put(`${base(novelId)}/${field}`, { value }).pipe(map(() => undefined));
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
