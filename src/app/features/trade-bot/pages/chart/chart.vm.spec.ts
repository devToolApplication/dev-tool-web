import { describe, expect, it } from 'vitest';
import type { RunTradeMark } from '../../models/chart/chart.model';
import { filterTrades, outcomeCounts, parseMarkerId, toChartMarkers, toWindowVerticals, toZoneBands } from './chart.vm';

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

  it('parseMarkerId đọc lại được id marker lệnh; id lạ là null', () => {
    expect(parseMarkerId('trade:BTCUSDT:12')).toEqual({ instrumentId: 'BTCUSDT', tradeNo: 12 });
    expect(parseMarkerId('signal:1')).toBeNull();
  });

  it('toZoneBands sắp top ≥ bottom', () => {
    expect(toZoneBands([{ id: 'z', from: 1000, to: 2000, top: 5, bottom: 9 }])[0]).toMatchObject({ top: 9, bottom: 5, from: 1, to: 2 });
  });
});
