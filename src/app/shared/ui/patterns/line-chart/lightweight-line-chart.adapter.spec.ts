import { describe, expect, it, vi } from 'vitest';
import type { ChartPalette } from '../../../utils/theme-colors';
import { LightweightLineChartAdapter } from './lightweight-line-chart.adapter';
import type { LineChartLib } from './lightweight-line-chart.adapter';

const palette: ChartPalette = { bg: '#fff', text: '#000', grid: '#ccc', primary: '#00f', up: '#0f0', down: '#f00', muted: '#999' } as ChartPalette;

function fakeLib() {
  const fitContent = vi.fn();
  const applyOptions = vi.fn();
  const createChart = vi.fn().mockReturnValue({ addSeries: vi.fn().mockReturnValue({ setData: vi.fn(), applyOptions: vi.fn() }), removeSeries: vi.fn(), applyOptions, remove: vi.fn(), timeScale: () => ({ fitContent }) });
  return { lib: { createChart, LineSeries: {}, LineStyle: { Solid: 0, Dashed: 2 } } as unknown as LineChartLib, createChart, fitContent, applyOptions };
}

describe('LightweightLineChartAdapter', () => {
  it('cho nén mốc thời gian đủ nhỏ để fitContent hiện trọn đường dài hàng chục nghìn điểm', () => {
    const { lib, createChart, fitContent } = fakeLib();
    const adapter = new LightweightLineChartAdapter(document.createElement('div'), palette, false, lib);
    adapter.setSeries([{ id: 'e', label: 'Equity', tone: 'primary', points: [{ time: 1, value: 1 }] }]);

    // Mặc định của thư viện là 0.5px/điểm: khung 1000px chỉ chứa được ~2000 điểm.
    expect(createChart.mock.calls[0][1].timeScale.minBarSpacing).toBeLessThanOrEqual(0.01);
    expect(fitContent).toHaveBeenCalled();
  });

  it('không gửi lại minBarSpacing khi đổi tuỳ chọn: thư viện sẽ huỷ fitContent đang chờ vẽ', () => {
    const { lib, applyOptions } = fakeLib();
    const adapter = new LightweightLineChartAdapter(document.createElement('div'), palette, false, lib);
    adapter.setSeries([{ id: 'e', label: 'Equity', tone: 'primary', points: [{ time: 1, value: 1 }] }]);
    adapter.setCompact(false);
    adapter.applyPalette(palette);

    expect(applyOptions).toHaveBeenCalledTimes(2);
    for (const [options] of applyOptions.mock.calls) expect(options.timeScale).not.toHaveProperty('minBarSpacing');
  });
});
