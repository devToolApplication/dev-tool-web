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
}
