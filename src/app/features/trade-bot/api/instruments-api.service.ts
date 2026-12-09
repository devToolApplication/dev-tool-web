import { HttpClient } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { Observable, map } from 'rxjs';
import { environment } from '../../../../enviroment/environment';
import type { BaseResponse, Page, PageDto } from '@core/http/base-response.model';
import { toPage } from '@core/http/base-response.model';
import { unwrapData } from '@core/http/error-message';
import { toHttpParams } from '@core/http/http-params';
import type { Instrument, InstrumentFees, InstrumentSearchCriteria, InstrumentStats } from '../models/instrument/instrument.model';

const base = () => `${environment.apiUrl.tradeBotUrl}/instruments`;

@Injectable({ providedIn: 'root' })
export class InstrumentsApiService {
  private readonly http = inject(HttpClient);

  searchInstruments(c: InstrumentSearchCriteria): Observable<Page<Instrument>> {
    return this.http.get<BaseResponse<PageDto<Instrument>>>(base(), { params: toHttpParams(c) }).pipe(map((r) => toPage(unwrapData(r), (d) => d as Instrument)));
  }

  getStats(): Observable<InstrumentStats> {
    return this.http.get<BaseResponse<InstrumentStats>>(`${base()}/stats`).pipe(map((r) => unwrapData(r)));
  }

  addInstrument(symbol: string): Observable<Instrument> {
    return this.http.post<BaseResponse<Instrument>>(base(), { symbol }).pipe(map((r) => unwrapData(r)));
  }

  setActive(id: string, active: boolean): Observable<Instrument> {
    return this.http.patch<BaseResponse<Instrument>>(`${base()}/${encodeURIComponent(id)}/active`, { active }).pipe(map((r) => unwrapData(r)));
  }

  updateFees(id: string, fees: InstrumentFees): Observable<Instrument> {
    return this.http.put<BaseResponse<Instrument>>(`${base()}/${encodeURIComponent(id)}/fees`, fees).pipe(map((r) => unwrapData(r)));
  }

  resync(id: string, from: string): Observable<Instrument> {
    return this.http.post<BaseResponse<Instrument>>(`${base()}/${encodeURIComponent(id)}/resync`, { from }).pipe(map((r) => unwrapData(r)));
  }
}
