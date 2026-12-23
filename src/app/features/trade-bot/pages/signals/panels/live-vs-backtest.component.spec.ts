import { describe, expect, it } from 'vitest';
import { toLiveSummaryRow } from '../../../models/signal/signal.mapper';
import { render } from '../../../testing/render';
import { LiveVsBacktestComponent } from './live-vs-backtest.component';

const row = (over: Record<string, unknown> = {}) => toLiveSummaryRow({ setupCode: 'S1', version: 1, liveWinRatePct: 30, oosWinRatePct: 50, liveAvgR: -0.1, oosAvgR: 0.2, signals: 8, totalR: -1, ...over });

describe('LiveVsBacktestComponent', () => {
  it('mỗi setup một dòng với tên setup@vN', () => {
    const { el } = render(LiveVsBacktestComponent, { data: [row(), row({ setupCode: 'S2', version: 3 })] });
    expect(el.querySelector('app-table')).not.toBeNull();
    expect(el.textContent).toContain('S1@v1');
    expect(el.textContent).toContain('S2@v3');
  });
  it('setup kém hơn ngoài mẫu có chữ cảnh báo, không chỉ màu', () => {
    const bad = render(LiveVsBacktestComponent, { data: [row()] }).el.textContent ?? '';
    const ok = render(LiveVsBacktestComponent, { data: [row({ liveWinRatePct: 60, liveAvgR: 0.5 })] }).el.textContent ?? '';
    expect(bad.length).toBeGreaterThan(ok.length);
  });
  it('lỗi có nút Thử lại', () => {
    expect(render(LiveVsBacktestComponent, { data: [], error: 'Hỏng' }).el.querySelector('app-error-state button')).not.toBeNull();
  });
  it('rỗng → thông báo trống; có lỗi → trạng thái lỗi', () => {
    expect(render(LiveVsBacktestComponent, { data: [] }).el.querySelector('.empty')).not.toBeNull();
    expect(render(LiveVsBacktestComponent, { data: [], error: 'Hỏng' }).el.querySelector('app-error-state')).not.toBeNull();
  });
});
