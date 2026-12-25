import type { Instrument } from '../../models/instrument/instrument.model';
import { describe, expect, it } from 'vitest';
import { backfillPct, buildInstrumentsTableConfig, needsAttention, candleAge, syncVariant, presetDate, toResyncDate, validateFee, validateResyncDate } from './instruments.vm';

const t = (k: string): string => k;

describe('instruments.vm', () => {
  it('syncVariant', () => {
    expect([syncVariant('OK'), syncVariant('BACKFILLING'), syncVariant('STALE'), syncVariant('ERROR')]).toEqual(['success', 'link', 'warning', 'danger']);
  });
  it('candleAge: phút, giờ, ngày; thiếu nến hoặc độ trễ → —', () => {
    const at = Date.UTC(2026, 0, 1, 15, 0);
    const age = (lagMinutes: number | null, last: number | null = at) => candleAge({ lastClosedCandleAt: last, lagMinutes }, (k) => `{n} ${k.split('.').at(-1)}`);
    expect([age(12), age(180), age(2900)]).toEqual(['12 minutes', '3 hours', '2 days']);
    expect(age(null)).toBe('—');
    expect(age(5, null)).toBe('—');
  });
  it('needsAttention: lỗi đứng trước chậm, coin bình thường bị bỏ', () => {
    const row = (id: string, syncState: 'OK' | 'STALE' | 'ERROR') => ({ id, syncState, stale: false }) as never;
    expect(needsAttention([row('a', 'OK'), row('b', 'STALE'), row('c', 'ERROR')]).map((i) => i.id)).toEqual(['c', 'b']);
  });
  it('backfillPct kẹp biên và xử lý tổng 0', () => {
    expect(backfillPct({ monthsDone: 14, monthsTotal: 30 })).toBe(47);
    expect(backfillPct({ monthsDone: 40, monthsTotal: 30 })).toBe(100);
    expect(backfillPct({ monthsDone: 1, monthsTotal: 0 })).toBe(0);
  });
  it('validateFee: 0–5%', () => {
    expect(validateFee(0)).toBeNull();
    expect(validateFee(5)).toBeNull();
    expect(validateFee(-0.1)).toBe('tradeBot.instruments.feeRange');
    expect(validateFee(5.1)).toBe('tradeBot.instruments.feeRange');
    expect(validateFee(null)).toBe('tradeBot.instruments.feeRange');
  });
  it('toResyncDate: lấy năm/tháng/ngày theo giờ địa phương, không dịch sang UTC', () => {
    expect(toResyncDate(new Date(2026, 2, 1, 0, 30))).toBe('2026-03-01');
    expect(toResyncDate(new Date(2026, 2, 1, 23, 59))).toBe('2026-03-01');
    expect(toResyncDate(new Date(2026, 0, 9))).toBe('2026-01-09');
  });
  it('presetDate: trừ đúng số tháng, kẹp ngày cuối tháng (31/05 trừ 3 tháng = 28/02)', () => {
    expect(toResyncDate(presetDate(1, new Date(2026, 5, 15)))).toBe('2026-05-15');
    expect(toResyncDate(presetDate(12, new Date(2026, 5, 15)))).toBe('2025-06-15');
    expect(toResyncDate(presetDate(3, new Date(2026, 4, 31)))).toBe('2026-02-28');
  });
  it('validateResyncDate: bắt buộc chọn ngày, không cho ngày tương lai, hôm nay hợp lệ', () => {
    const now = new Date(2026, 5, 1, 12, 0).getTime();
    expect(validateResyncDate(null, now)).toBe('tradeBot.instruments.fromRequired');
    expect(validateResyncDate(new Date(2026, 0, 15), now)).toBeNull();
    expect(validateResyncDate(new Date(2026, 5, 1), now)).toBeNull();
    expect(validateResyncDate(new Date(2026, 5, 2), now)).toBe('tradeBot.instruments.fromFuture');
  });
  it('bảng: dòng lỗi là is-danger, dòng chậm là is-warning', () => {
    const cfg = buildInstrumentsTableConfig(t);
    const base = { id: 'x', symbol: 'X', exchange: 'B', active: true, monthsDone: 1, monthsTotal: 1, historyMonths: null, lastClosedCandleAt: null, lagMinutes: null, feePct: 0.04, slippagePct: 0.03, tags: [], stale: false, lastError: null, gapsConfirmed: [] } as const;
    expect(cfg.rowClass?.({ ...base, syncState: 'ERROR' })).toBe('is-danger');
    expect(cfg.rowClass?.({ ...base, syncState: 'OK', stale: true })).toBe('is-warning');
    expect(cfg.rowClass?.({ ...base, syncState: 'OK' })).toBeNull();
  });
  it('bảng mở chi tiết bằng icon có nhãn theo coin', () => {
    const config = buildInstrumentsTableConfig((key) => key === 'tradeBot.instruments.open' ? 'Mở {symbol}' : key);
    const instrument = { id: 'BTCUSDT', symbol: 'BTCUSDT' } as Instrument;
    expect(config.rowActions?.map((action) => action.id)).toEqual(['open']);
    expect(config.rowActions?.[0]?.icon).toBe('pi pi-chevron-right');
    expect(config.rowActions?.[0]?.label).toEqual(expect.any(Function));
    expect((config.rowActions?.[0]?.label as (row: Instrument) => string)(instrument)).toBe('Mở BTCUSDT');
  });
});

describe('cột Lịch sử (tháng)', () => {
  const value = (over: Partial<Instrument>) => buildInstrumentsTableConfig().columns.find((c) => c.key === 'backfill')!.value!({ syncState: 'OK', monthsDone: 1, monthsTotal: 1, historyMonths: 24, ...over } as Instrument);
  it('đã tải xong → số tháng lịch sử; đang tải → tiến độ; chưa có dữ liệu → —', () => {
    expect(value({})).toBe('24');
    expect(value({ syncState: 'BACKFILLING', monthsDone: 3, monthsTotal: 12 })).toBe('3/12');
    expect(value({ syncState: 'PENDING', monthsDone: 0, monthsTotal: 0, historyMonths: null })).toBe('—');
  });
});
