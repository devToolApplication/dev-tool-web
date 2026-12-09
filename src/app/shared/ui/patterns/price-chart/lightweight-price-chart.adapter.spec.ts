import { beforeEach, describe, expect, it, vi } from 'vitest';
import type { ChartPalette } from '../../../utils/theme-colors';

const mocks = vi.hoisted(() => {
  const candles = {
    setData: vi.fn(),
    applyOptions: vi.fn(),
    attachPrimitive: vi.fn(),
    detachPrimitive: vi.fn(),
    createPriceLine: vi.fn((o: unknown) => ({ o })),
    removePriceLine: vi.fn(),
  };
  const timeScale = {
    subscribeVisibleTimeRangeChange: vi.fn(),
    unsubscribeVisibleTimeRangeChange: vi.fn(),
  };
  const chart = {
    addSeries: vi.fn(() => candles),
    removeSeries: vi.fn(),
    applyOptions: vi.fn(),
    remove: vi.fn(),
    resize: vi.fn(),
    timeScale: vi.fn(() => timeScale),
    subscribeClick: vi.fn(),
    unsubscribeClick: vi.fn(),
    subscribeCrosshairMove: vi.fn(),
    unsubscribeCrosshairMove: vi.fn(),
  };
  const markersApi = { setMarkers: vi.fn() };
  return { candles, timeScale, chart, markersApi };
});

const lib = {
  CandlestickSeries: 'Candlestick',
  LineSeries: 'Line',
  HistogramSeries: 'Histogram',
  LineStyle: { Solid: 0, Dashed: 2 },
  createChart: vi.fn(() => mocks.chart),
  createSeriesMarkers: vi.fn(() => mocks.markersApi),
} as unknown as ChartLib;

import { LightweightPriceChartAdapter } from './lightweight-price-chart.adapter';
import type { ChartLib } from './lightweight-price-chart.adapter';

const light: ChartPalette = { bg: '#fff', grid: '#eee', text: '#475569', up: '#16a34a', down: '#dc2626', zone: '#f59e0b', ma: '#2563eb', ai: '#5b21b6', ok: '#15803d', bad: '#b91c1c', primary: '#4338ca', muted: '#475569' };
const dark: ChartPalette = { ...light, bg: '#0b1220', up: '#22c55e', down: '#ef4444' };

function create() {
  const cb = { onMarkerClick: vi.fn(), onVisibleRange: vi.fn(), onCrosshair: vi.fn() };
  return { adapter: new LightweightPriceChartAdapter(document.createElement('div'), light, cb, lib), cb };
}

describe('LightweightPriceChartAdapter', () => {
  beforeEach(() => vi.clearAllMocks());

  it('setBars đổi PriceBar sang dữ liệu nến đúng trường', () => {
    const { adapter } = create();
    adapter.setBars([{ time: 100, open: 1, high: 3, low: 0.5, close: 2, volume: 9 }]);
    expect(mocks.candles.setData).toHaveBeenCalledWith([{ time: 100, open: 1, high: 3, low: 0.5, close: 2 }]);
  });

  it('setMarkers map tone sang màu palette và vị trí', () => {
    const { adapter } = create();
    adapter.setMarkers([
      { id: 'b', time: 20, position: 'below', shape: 'arrowUp', tone: 'bad' },
      { id: 'a', time: 10, position: 'above', shape: 'circle', tone: 'ai', text: 'AI' },
    ]);
    expect(mocks.markersApi.setMarkers).toHaveBeenCalledWith([
      { id: 'a', time: 10, position: 'aboveBar', shape: 'circle', color: light.ai, text: 'AI' },
      { id: 'b', time: 20, position: 'belowBar', shape: 'arrowUp', color: light.bad, text: undefined },
    ]);
  });

  it('setLines tạo price line theo tone và gỡ line cũ', () => {
    const { adapter } = create();
    adapter.setLines([{ id: 'sl', price: 10, tone: 'down', dashed: true, label: 'SL' }]);
    expect(mocks.candles.createPriceLine).toHaveBeenCalledWith(expect.objectContaining({ price: 10, color: light.down, lineStyle: 2, title: 'SL' }));
    adapter.setLines([]);
    expect(mocks.candles.removePriceLine).toHaveBeenCalledTimes(1);
  });

  it('applyPalette gọi applyOptions của chart và series nến', () => {
    const { adapter } = create();
    mocks.chart.applyOptions.mockClear();
    adapter.applyPalette(dark);
    expect(mocks.chart.applyOptions).toHaveBeenCalledWith(expect.objectContaining({ layout: expect.objectContaining({ background: { color: '#0b1220' } }) }));
    expect(mocks.candles.applyOptions).toHaveBeenCalledWith(expect.objectContaining({ upColor: '#22c55e' }));
  });

  it('bấm marker (hoveredObjectId) → onMarkerClick', () => {
    const { cb } = create();
    const handler = mocks.chart.subscribeClick.mock.calls[0][0] as (p: unknown) => void;
    handler({ hoveredObjectId: 'm1' });
    handler({ hoveredObjectId: undefined });
    expect(cb.onMarkerClick).toHaveBeenCalledTimes(1);
    expect(cb.onMarkerClick).toHaveBeenCalledWith('m1');
  });

  it('destroy gỡ listener và remove()', () => {
    const { adapter } = create();
    adapter.destroy();
    expect(mocks.chart.unsubscribeClick).toHaveBeenCalled();
    expect(mocks.chart.unsubscribeCrosshairMove).toHaveBeenCalled();
    expect(mocks.timeScale.unsubscribeVisibleTimeRangeChange).toHaveBeenCalled();
    expect(mocks.chart.remove).toHaveBeenCalled();
  });
});
