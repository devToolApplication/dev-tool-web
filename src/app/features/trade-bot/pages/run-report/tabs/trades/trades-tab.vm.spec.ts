import { describe, expect, it } from 'vitest';
import { buildTradesTableConfig, filtersFromQuery, toTradeChartModel, tradeRowKey } from './trades-tab.vm';

const o = { entryTime: 1_700_000_000_000, exitTime: 1_700_003_600_000, entryPrice: 100, exitPrice: 98, sl: 101, tp: 98, zoneTop: 101.5, zoneBottom: 100 };
const candles = [{ t: 1_700_000_000_000, o: 1, h: 2, l: 0.5, c: 1.5, v: 10 }];

describe('toTradeChartModel', () => {
  it('SELL thắng: 2 marker, 2 đường SL/TP, 1 dải vùng; thời gian đổi sang giây', () => {
    const m = toTradeChartModel(candles, o, 'SELL');
    expect(m.bars[0].time).toBe(1_700_000_000);
    expect(m.markers).toHaveLength(2);
    expect(m.markers[0]).toMatchObject({ id: 'entry', shape: 'arrowDown', position: 'above' });
    expect(m.markers[1]).toMatchObject({ id: 'exit', tone: 'ok' });
    expect(m.lines.map((l) => [l.id, l.dashed])).toEqual([['sl', true], ['tp', true]]);
    expect(m.bands).toHaveLength(1);
    expect(m.bands[0]).toMatchObject({ top: 101.5, bottom: 100, from: 1_700_000_000, to: 1_700_003_600 });
  });
  it('thua → marker exit tone bad; không TP/vùng → bỏ đường TP và dải', () => {
    const m = toTradeChartModel(candles, { ...o, exitPrice: 101, tp: null, zoneTop: null, zoneBottom: null }, 'SELL');
    expect(m.markers[1].tone).toBe('bad');
    expect(m.lines).toHaveLength(1);
    expect(m.bands).toHaveLength(0);
  });
  it('BUY đảo vị trí marker; chưa có overlays chỉ trả nến', () => {
    expect(toTradeChartModel(candles, { ...o, exitPrice: 102 }, 'BUY').markers[0]).toMatchObject({ shape: 'arrowUp', position: 'below' });
    expect(toTradeChartModel(candles, null, 'BUY')).toMatchObject({ markers: [], lines: [], bands: [] });
  });
});

describe('table + filters', () => {
  it('rowKey và cột có ưu tiên mobile', () => {
    const c = buildTradesTableConfig();
    expect(c.rowKey({ instrumentId: 'BTCUSDT', tradeNo: 3 } as never)).toBe('BTCUSDT:3');
    expect(tradeRowKey({ instrumentId: 'X', tradeNo: 1 })).toBe('X:1');
    expect(c.columns.filter((x) => x.mobilePriority).length).toBeGreaterThanOrEqual(3);
  });
  it('filtersFromQuery đọc chuỗi và số, bỏ giá trị không hợp lệ', () => {
    const q: Record<string, string> = { instrument: 'BTCUSDT', minR: '0.5', year: 'abc', bucket: '' };
    expect(filtersFromQuery((k) => q[k] ?? null)).toEqual({ instrument: 'BTCUSDT', minR: 0.5 });
  });
});
