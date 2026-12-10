import { describe, expect, it } from 'vitest';
import { backfillPct, buildInstrumentsTableConfig, lastCandleText, statTones, syncVariant, validateFee, validateResyncFrom, validateSymbol } from './instruments.vm';

const t = (k: string): string => (k === 'tradeBot.instruments.lag' ? 'trễ {n} phút' : k);

describe('instruments.vm', () => {
  it('statTones: số 0 → ok; đang tải/chậm → warning; lỗi → danger', () => {
    expect(statTones({ active: 9, total: 10, backfilling: 0, stale: 0, errors: 0 })).toEqual({ active: 'ok', backfilling: 'ok', stale: 'ok', errors: 'ok' });
    expect(statTones({ active: 9, total: 10, backfilling: 1, stale: 2, errors: 3 })).toEqual({ active: 'ok', backfilling: 'warning', stale: 'warning', errors: 'danger' });
  });
  it('syncVariant', () => {
    expect([syncVariant('OK'), syncVariant('BACKFILLING'), syncVariant('STALE'), syncVariant('ERROR')]).toEqual(['success', 'link', 'warning', 'danger']);
  });
  it('lastCandleText: "15:00 · trễ 0 phút"; thiếu nến → —; thiếu độ trễ → chỉ giờ', () => {
    const at = Date.UTC(2026, 0, 1, 15, 0);
    expect(lastCandleText({ lastClosedCandleAt: at, lagMinutes: 0 }, t)).toBe('15:00 · trễ 0 phút');
    expect(lastCandleText({ lastClosedCandleAt: null, lagMinutes: null }, t)).toBe('—');
    expect(lastCandleText({ lastClosedCandleAt: at, lagMinutes: null }, t)).toBe('15:00');
  });
  it('backfillPct kẹp biên và xử lý tổng 0', () => {
    expect(backfillPct({ monthsDone: 14, monthsTotal: 30 })).toBe(47);
    expect(backfillPct({ monthsDone: 40, monthsTotal: 30 })).toBe(100);
    expect(backfillPct({ monthsDone: 1, monthsTotal: 0 })).toBe(0);
  });
  it('validateSymbol: viết thường vẫn hợp lệ; ký tự lạ, quá ngắn, rỗng thì lỗi', () => {
    expect(validateSymbol('btcusdt')).toBeNull();
    expect(validateSymbol('')).toBe('tradeBot.instruments.symbolRequired');
    expect(validateSymbol('BTC-USDT')).toBe('tradeBot.instruments.symbolInvalid');
    expect(validateSymbol('BTC')).toBe('tradeBot.instruments.symbolInvalid');
  });
  it('validateFee: 0–5%', () => {
    expect(validateFee(0)).toBeNull();
    expect(validateFee(5)).toBeNull();
    expect(validateFee(-0.1)).toBe('tradeBot.instruments.feeRange');
    expect(validateFee(5.1)).toBe('tradeBot.instruments.feeRange');
    expect(validateFee(null)).toBe('tradeBot.instruments.feeRange');
  });
  it('validateResyncFrom: định dạng, ngày không tồn tại, tương lai', () => {
    const now = Date.UTC(2026, 5, 1);
    expect(validateResyncFrom('2026-01-15', now)).toBeNull();
    expect(validateResyncFrom('15/01/2026', now)).toBe('tradeBot.instruments.fromInvalid');
    expect(validateResyncFrom('2026-02-31', now)).toBe('tradeBot.instruments.fromInvalid');
    expect(validateResyncFrom('2026-12-01', now)).toBe('tradeBot.instruments.fromFuture');
  });
  it('bảng: dòng lỗi là is-danger, dòng chậm là is-warning', () => {
    const cfg = buildInstrumentsTableConfig(t);
    const base = { id: 'x', symbol: 'X', exchange: 'B', active: true, monthsDone: 1, monthsTotal: 1, lastClosedCandleAt: null, lagMinutes: null, feePct: 0.04, slippagePct: 0.03, tags: [], stale: false, lastError: null, gapsConfirmed: [] } as const;
    expect(cfg.rowClass?.({ ...base, syncState: 'ERROR' })).toBe('is-danger');
    expect(cfg.rowClass?.({ ...base, syncState: 'OK', stale: true })).toBe('is-warning');
    expect(cfg.rowClass?.({ ...base, syncState: 'OK' })).toBeNull();
  });
});
