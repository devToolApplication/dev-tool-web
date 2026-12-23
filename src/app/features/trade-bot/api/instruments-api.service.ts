import { HttpClient } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { Observable, map } from 'rxjs';
import { environment } from '../../../../enviroment/environment';
import type { BaseResponse, Page, PageDto } from '@core/http/base-response.model';
import { toPage } from '@core/http/base-response.model';
import { unwrapData } from '@core/http/error-message';
import { toHttpParams } from '@core/http/http-params';
import { pctToBps, toInstrument } from '../models/instrument/instrument.mapper';
import { DEFAULT_MARKET_SOURCE } from '../models/instrument/instrument.model';
import type { Instrument, InstrumentFees, InstrumentSearchCriteria, InstrumentStats, InstrumentSync, MarketSource } from '../models/instrument/instrument.model';

const base = () => `${environment.apiUrl.tradeBotUrl}/instruments`;
const adminBase = () => `${environment.apiUrl.tradeBotAdminUrl}/instruments`;

/** `GET /instruments` tối đa 100 dòng mỗi trang (MAX_PAGE_SIZE của BE). */
const STATS_PAGE_SIZE = 100;
const SYMBOLS_DEFAULT_LIMIT = 50;

/** Trạng thái hiển thị của web sang `status` BE; STALE do web tự tính nên BE không lọc được. */
const SYNC_TO_STATUS: Partial<Record<InstrumentSync, string>> = { OK: 'READY', BACKFILLING: 'BACKFILLING', PENDING: 'NEW', ERROR: 'ERROR' };

@Injectable({ providedIn: 'root' })
export class InstrumentsApiService {
  private readonly http = inject(HttpClient);

  /**
   * BE không có ô tìm theo mã: `q` được lọc trên trang vừa tải, nên tổng số trang chỉ đúng khi không có `q`.
   */
  searchInstruments(c: InstrumentSearchCriteria): Observable<Page<Instrument>> {
    const { q, syncState, ...rest } = c;
    const status = syncState ? SYNC_TO_STATUS[syncState] : null;
    const params = toHttpParams({ ...rest, status });
    const term = q?.trim().toUpperCase();
    return this.http.get<BaseResponse<PageDto<unknown>>>(base(), { params }).pipe(
      map((r) => toPage(unwrapData(r), (d) => toInstrument(d))),
      map((page) => {
        const items = page.items.filter((i) => (term ? i.symbol.includes(term) : true) && (syncState === 'STALE' ? i.stale : true) && (syncState === 'PENDING' ? i.syncState === 'PENDING' : true));
        return { ...page, items };
      }),
    );
  }

  getStats(): Observable<InstrumentStats> {
    return this.http.get<BaseResponse<PageDto<unknown>>>(base(), { params: toHttpParams({ size: STATS_PAGE_SIZE }) }).pipe(
      map((r) => toPage(unwrapData(r), (d) => toInstrument(d)).items),
      map((items) => ({
        active: items.filter((i) => i.active).length,
        total: items.length,
        backfilling: items.filter((i) => i.syncState === 'BACKFILLING').length,
        stale: items.filter((i) => i.stale).length,
        errors: items.filter((i) => i.syncState === 'ERROR').length,
      })),
    );
  }

  /** Mã sàn còn có thể thêm thành coin (BE đã loại các mã đã có), lọc theo tiền tố `prefix`. */
  searchSymbols(prefix: string, limit: number = SYMBOLS_DEFAULT_LIMIT, source: MarketSource = DEFAULT_MARKET_SOURCE): Observable<string[]> {
    const q = prefix.trim();
    const params = toHttpParams({ source, q: q || null, limit });
    return this.http.get<BaseResponse<{ symbol: string }[]>>(`${adminBase()}/symbols`, { params }).pipe(map((r) => unwrapData(r).map((s) => s.symbol)));
  }

  /** Mã ngắn của các coin đang có trong hệ thống (dùng cho ô chọn coin). */
  listSymbols(): Observable<string[]> {
    return this.http.get<BaseResponse<PageDto<unknown>>>(base(), { params: toHttpParams({ size: STATS_PAGE_SIZE }) }).pipe(
      map((r) => toPage(unwrapData(r), (d) => toInstrument(d)).items.map((i) => i.symbol)),
    );
  }

  /** Lựa chọn coin: `value` là id đầy đủ (`BINANCE_UM:BTCUSDT`) mà BE cần trong spec, `label` là mã ngắn. */
  listChoices(): Observable<{ value: string; label: string }[]> {
    return this.http.get<BaseResponse<PageDto<unknown>>>(base(), { params: toHttpParams({ size: STATS_PAGE_SIZE }) }).pipe(
      map((r) => toPage(unwrapData(r), (d) => toInstrument(d)).items.map((i) => ({ value: i.id, label: i.symbol }))),
    );
  }

  addInstrument(symbol: string, source: MarketSource = DEFAULT_MARKET_SOURCE): Observable<Instrument> {
    return this.http
      .post<BaseResponse<unknown>>(adminBase(), { source, symbol, active: false })
      .pipe(map((r) => toInstrument(unwrapData(r))));
  }

  setActive(id: string, active: boolean): Observable<Instrument> {
    return this.http.patch<BaseResponse<unknown>>(`${adminBase()}/${encodeURIComponent(id)}`, { active }).pipe(map((r) => toInstrument(unwrapData(r))));
  }

  updateFees(id: string, fees: InstrumentFees): Observable<Instrument> {
    const body = { feeBps: pctToBps(fees.feePct), slippageBps: pctToBps(fees.slippagePct), tags: fees.tags };
    return this.http.patch<BaseResponse<unknown>>(`${adminBase()}/${encodeURIComponent(id)}`, body).pipe(map((r) => toInstrument(unwrapData(r))));
  }

  resync(id: string, from: string): Observable<Instrument> {
    return this.http
      .post<BaseResponse<unknown>>(`${adminBase()}/${encodeURIComponent(id)}/resync`, {}, { params: toHttpParams({ from }) })
      .pipe(map((r) => toInstrument(unwrapData(r))));
  }
}
