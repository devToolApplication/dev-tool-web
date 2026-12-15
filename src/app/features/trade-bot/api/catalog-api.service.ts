import { HttpClient } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { Observable, map } from 'rxjs';
import { environment } from '../../../../enviroment/environment';
import type { BaseResponse } from '@core/http/base-response.model';
import { unwrapData } from '@core/http/error-message';
import { toCatalogEntries } from '../models/rule/catalog.mapper';
import { toExitTypes } from '../models/setup/exit-types.mapper';
import type { ExitTypes } from '../models/setup/exit-types.model';
import type { CatalogEntry } from '../models/rule/rule.model';

@Injectable({ providedIn: 'root' })
export class CatalogApiService {
  private readonly http = inject(HttpClient);

  listRuleTypes(): Observable<CatalogEntry[]> {
    return this.http.get<BaseResponse<unknown[]>>(`${environment.apiUrl.tradeBotUrl}/catalog/rule-types`).pipe(map((r) => toCatalogEntries(unwrapData(r))));
  }

  getExitTypes(): Observable<ExitTypes> {
    return this.http.get<BaseResponse<unknown>>(`${environment.apiUrl.tradeBotUrl}/catalog/exit-types`).pipe(map((r) => toExitTypes(unwrapData(r))));
  }
}
