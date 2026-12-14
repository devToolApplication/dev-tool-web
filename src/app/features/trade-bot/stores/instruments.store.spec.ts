import { HttpErrorResponse } from '@angular/common/http';
import { TestBed } from '@angular/core/testing';
import { Subject, of, throwError } from 'rxjs';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { ToastService } from '@core/notifications/toast.service';
import { InstrumentsApiService } from '../api/instruments-api.service';
import type { Instrument } from '../models/instrument/instrument.model';
import { InstrumentsStore } from './instruments.store';

const inst = (id: string, active = true): Instrument => ({ id, symbol: id, exchange: 'B', active, syncState: 'OK', monthsDone: 30, monthsTotal: 30, lastClosedCandleAt: null, lagMinutes: null, feePct: 0.04, slippagePct: 0.03, tags: [], stale: false, lastError: null, gapsConfirmed: [] });
const page = (items: Instrument[]) => of({ items, page: 0, size: 20, totalElements: items.length, totalPages: 1, counts: null });
const httpErr = (status: number, code: string, message: string) => new HttpErrorResponse({ status, error: { errorCode: code, errorMessage: message, data: null } });

describe('InstrumentsStore', () => {
  let api: Record<string, ReturnType<typeof vi.fn>>;
  let toast: { error: ReturnType<typeof vi.fn> };
  const make = () => {
    TestBed.resetTestingModule();
    TestBed.configureTestingModule({ providers: [InstrumentsStore, { provide: InstrumentsApiService, useValue: api }, { provide: ToastService, useValue: toast }] });
    const s = TestBed.inject(InstrumentsStore);
    s.load({});
    return s;
  };
  beforeEach(() => {
    toast = { error: vi.fn() };
    api = {
      searchInstruments: vi.fn().mockReturnValue(page([inst('BTCUSDT'), inst('ETHUSDT', false)])),
      getStats: vi.fn().mockReturnValue(of({ active: 1, total: 2, backfilling: 0, stale: 0, errors: 0 })),
      setActive: vi.fn((id: string, active: boolean) => of(inst(id, active))),
      addInstrument: vi.fn().mockReturnValue(of(inst('SOLUSDT'))),
      updateFees: vi.fn().mockReturnValue(of({ ...inst('BTCUSDT'), feePct: 0.1 })),
      searchSymbols: vi.fn().mockReturnValue(of(['SOLUSDT', 'BNBUSDT'])),
      resync: vi.fn().mockReturnValue(of({ ...inst('BTCUSDT'), syncState: 'BACKFILLING' })),
    };
  });

  it('tải danh sách và thống kê', () => {
    const s = make();
    expect(s.rows()).toHaveLength(2);
    expect(s.stats()?.total).toBe(2);
    expect(s.hasLoaded()).toBe(true);
  });

  it('bật/tắt lạc quan: đổi ngay trước khi API trả về; xong thì mở khoá công tắc và tải lại thống kê', () => {
    const s = make();
    const reply = new Subject<Instrument>();
    api['setActive'].mockReturnValue(reply);
    api['getStats'].mockClear();
    s.toggle('ETHUSDT', true);
    expect(s.rows().find((r) => r.id === 'ETHUSDT')?.active).toBe(true);
    expect(s.pending().has('ETHUSDT')).toBe(true);
    s.toggle('ETHUSDT', false);
    expect(api['setActive']).toHaveBeenCalledTimes(1);
    reply.next(inst('ETHUSDT', true));
    reply.complete();
    expect(s.pending().size).toBe(0);
    expect(api['getStats']).toHaveBeenCalledTimes(1);
  });

  it('setActive lỗi → công tắc về cũ và có toast lỗi', () => {
    api['setActive'].mockReturnValue(throwError(() => httpErr(500, 'TRADE_BOT_INTERNAL', 'Không đổi được trạng thái coin')));
    const s = make();
    s.toggle('BTCUSDT', false);
    expect(s.rows().find((r) => r.id === 'BTCUSDT')?.active).toBe(true);
    expect(toast.error).toHaveBeenCalledWith('Không đổi được trạng thái coin');
    expect(s.pending().size).toBe(0);
  });

  it('không gọi API khi trạng thái không đổi', () => {
    const s = make();
    s.toggle('BTCUSDT', true);
    expect(api['setActive']).not.toHaveBeenCalled();
  });

  it('SYMBOL_NOT_FOUND → lỗi tại ô nhập, không gọi onDone (dialog không đóng)', () => {
    api['addInstrument'].mockReturnValue(throwError(() => httpErr(404, 'SYMBOL_NOT_FOUND', 'Binance không có cặp FAKEUSDT')));
    const s = make();
    const done = vi.fn();
    s.add('fakeusdt', done);
    expect(api['addInstrument']).toHaveBeenCalledWith('FAKEUSDT', 'BINANCE_UM');
    expect(s.addError()).toBe('Binance không có cặp FAKEUSDT');
    expect(done).not.toHaveBeenCalled();
    expect(s.isSaving()).toBe(false);
  });

  it('thêm coin thành công → tải lại và đóng dialog', () => {
    const s = make();
    const done = vi.fn();
    s.add('SOLUSDT', done);
    expect(done).toHaveBeenCalled();
    expect(s.addError()).toBeNull();
  });

  it('sửa phí và tải lại cập nhật dòng; lỗi hiện formError', () => {
    const s = make();
    const done = vi.fn();
    s.updateFees('BTCUSDT', { feePct: 0.1, slippagePct: 0.03, tags: [] }, done);
    expect(s.rows().find((r) => r.id === 'BTCUSDT')?.feePct).toBe(0.1);
    api['resync'].mockReturnValue(throwError(() => httpErr(500, 'X', 'Không tải lại được')));
    s.resync('BTCUSDT', '2026-01-01', done);
    expect(s.formError()).toBe('Không tải lại được');
  });
  describe('danh sách mã có thể thêm', () => {
    it('loadSymbols nạp options và xoá lỗi cũ', () => {
      const s = make();
      s.loadSymbols('');
      expect(api['searchSymbols']).toHaveBeenCalledWith('', undefined, 'BINANCE_UM');
      expect(s.symbolOptions()).toEqual(['SOLUSDT', 'BNBUSDT']);
      expect(s.symbolsError()).toBeNull();
      expect(s.symbolsLoading()).toBe(false);
    });

    it('loadSymbols với nguồn OANDA gọi API với nguồn đó; BE đang tắt nguồn (409) → hiện lỗi, không tự về ô gõ tay', () => {
      api['searchSymbols'].mockReturnValueOnce(throwError(() => httpErr(409, 'MARKET_SOURCE_DISABLED', 'Nguồn OANDA chưa bật')));
      const s = make();
      s.loadSymbols('EUR', 'OANDA');
      expect(api['searchSymbols']).toHaveBeenCalledWith('EUR', undefined, 'OANDA');
      expect(s.symbolsError()).toBe('Nguồn OANDA chưa bật');
      expect(s.symbolOptions()).toEqual([]);
    });

    it('add với nguồn OANDA gửi nguồn xuống API', () => {
      const s = make();
      s.add('eur_usd', vi.fn(), 'OANDA');
      expect(api['addInstrument']).toHaveBeenCalledWith('EUR_USD', 'OANDA');
    });

    it('searchSymbols debounce 250ms và chỉ gọi với lần gõ cuối', () => {
      vi.useFakeTimers();
      try {
        const s = make();
        s.searchSymbols('S');
        s.searchSymbols('SO');
        s.searchSymbols('SOL');
        vi.advanceTimersByTime(249);
        expect(api['searchSymbols']).not.toHaveBeenCalled();
        vi.advanceTimersByTime(1);
        expect(api['searchSymbols']).toHaveBeenCalledTimes(1);
        expect(api['searchSymbols']).toHaveBeenCalledWith('SOL', undefined, 'BINANCE_UM');
      } finally {
        vi.useRealTimers();
      }
    });

    it('lỗi tải đặt symbolsError và để options rỗng', () => {
      api['searchSymbols'] = vi.fn().mockReturnValue(throwError(() => httpErr(502, 'EXTERNAL_SERVICE_FAILED', 'Binance lỗi')));
      const s = make();
      s.loadSymbols('');
      expect(s.symbolOptions()).toEqual([]);
      expect(s.symbolsError()).toBe('Binance lỗi');
      expect(s.symbolsLoading()).toBe(false);
    });
  });
});
