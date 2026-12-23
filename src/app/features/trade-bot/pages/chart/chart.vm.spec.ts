import { describe, expect, it } from 'vitest';
import type { RunTradeMark } from '../../models/chart/chart.model';
import { filterTrades, outcomeCounts, parseMarkerId, toChartMarkers, toWindowVerticals, toZoneBands, parseChartUrlState, toCoinOptions, toLayersQuery, toQueryList, toRunOptions } from './chart.vm';

const trades: RunTradeMark[] = [
  { tradeNo: 1, instrumentId: 'BTCUSDT', entryTime: 1_700_000_000_000, side: 'BUY', exitReason: 'TP', r: 1.5 },
  { tradeNo: 2, instrumentId: 'BTCUSDT', entryTime: 1_700_003_600_000, side: 'SELL', exitReason: 'SL', r: -1 },
  { tradeNo: 3, instrumentId: 'BTCUSDT', entryTime: 1_700_007_200_000, side: 'BUY', exitReason: 'TIMEOUT', r: -0.2 },
];

describe('chart.vm', () => {
  it('toChartMarkers(trades, loss) chỉ giữ lệnh thua và dùng ký hiệu theo lý do thoát', () => {
    const m = toChartMarkers(trades, 'loss');
    expect(m.map((x) => x.id)).toEqual(['trade:BTCUSDT:2', 'trade:BTCUSDT:3']);
    expect(m[0]).toMatchObject({ shape: 'arrowDown', position: 'above', tone: 'bad', text: '✕ #2' });
    expect(m[1].text).toBe('⏱ #3');
  });

  it('win giữ lệnh thắng, all giữ tất cả; time tính bằng giây', () => {
    expect(filterTrades(trades, 'win')).toHaveLength(1);
    expect(toChartMarkers(trades, 'all')).toHaveLength(3);
    expect(toChartMarkers(trades, 'win')[0]).toMatchObject({ time: 1_700_000_000, text: '✓ #1', tone: 'ok' });
    expect(outcomeCounts(trades)).toEqual({ all: 3, win: 1, loss: 2 });
  });

  it('toWindowVerticals sinh nhãn Huấn luyện/Kiểm tra theo cửa sổ', () => {
    const v = toWindowVerticals([{ index: 4, trainFrom: 1000_000, trainTo: 2000_000, testFrom: 2000_000, testTo: 3000_000 }], { train: 'Huấn luyện', test: 'Kiểm tra' });
    expect(v).toEqual([
      { id: 'w4-train', time: 1000, label: 'Huấn luyện · CS4', tone: 'muted' },
      { id: 'w4-test', time: 2000, label: 'Kiểm tra · CS4', tone: 'active' },
    ]);
  });

  it('hai ranh giới cùng thời điểm gộp một vạch, một nhãn (không in đè)', () => {
    const win = (index: number, trainFrom: number, testFrom: number) => ({ index, trainFrom, trainTo: testFrom, testFrom, testTo: testFrom + 500_000 });
    const v = toWindowVerticals([win(3, 1000_000, 2000_000), win(4, 2000_000, 3000_000)], { train: 'Huấn luyện', test: 'Kiểm tra' });
    expect(v.map((x) => [x.time, x.label, x.tone])).toEqual([
      [1000, 'Huấn luyện · CS3', 'muted'],
      [2000, 'Kiểm tra · CS3 / Huấn luyện · CS4', 'active'],
      [3000, 'Kiểm tra · CS4', 'active'],
    ]);
  });

  it('parseMarkerId đọc lại được id marker lệnh; id lạ là null', () => {
    expect(parseMarkerId('trade:BTCUSDT:12')).toEqual({ instrumentId: 'BTCUSDT', tradeNo: 12 });
    expect(parseMarkerId('signal:1')).toBeNull();
  });

  it('toZoneBands sắp top ≥ bottom', () => {
    expect(toZoneBands([{ id: 'z', from: 1000, to: 2000, top: 5, bottom: 9 }])[0]).toMatchObject({ top: 9, bottom: 5, from: 1, to: 2 });
  });
});

describe('parseChartUrlState', () => {
  const q = (o: Record<string, string>) => ({ get: (k: string) => o[k] ?? null });

  it('thiếu param → mặc định BINANCE_UM:BTCUSDT, H1, mọi kết quả, bộ lớp mặc định, không pane', () => {
    const s = parseChartUrlState(q({}));
    expect(s).toMatchObject({ instrumentId: 'BINANCE_UM:BTCUSDT', tf: 'H1', runId: null, outcome: 'all' });
    expect([...s.layers].sort()).toEqual(['live', 'trades', 'windows']);
    expect(s.panes.size).toBe(0);
  });

  it('giá trị lạ bị loại: tf, outcome, lớp, pane', () => {
    const s = parseChartUrlState(q({ tf: 'X9', outcome: 'draw', layers: 'ma,zzz,signals', panes: 'rsi,foo' }));
    expect(s.tf).toBe('H1');
    expect(s.outcome).toBe('all');
    expect([...s.layers].sort()).toEqual(['ma', 'signals']);
    expect([...s.panes]).toEqual(['rsi']);
  });

  it('layers rỗng (tắt hết) khác thiếu param: không có lớp nào', () => {
    expect(parseChartUrlState(q({ layers: '' })).layers.size).toBe(0);
  });
});

describe('toLayersQuery / toQueryList', () => {
  it('đúng bộ mặc định → null; tắt hết → chuỗi rỗng; còn lại sắp xếp', () => {
    expect(toLayersQuery(new Set(['trades', 'windows', 'live']))).toBeNull();
    expect(toLayersQuery(new Set())).toBe('');
    expect(toLayersQuery(new Set(['zones', 'ma']))).toBe('ma,zones');
    expect(toQueryList(new Set())).toBeNull();
  });
});

describe('toCoinOptions / toRunOptions', () => {
  it('tạo nhãn cho coin và run', () => {
    expect(toCoinOptions(['BTCUSDT'])).toEqual([{ label: 'BTCUSDT', value: 'BINANCE_UM:BTCUSDT' }]);
    expect(toRunOptions([{ setupCode: 'S', version: 2, runId: 'r1' }])).toEqual([{ label: 'S v2 · r1', value: 'r1' }]);
  });
});
