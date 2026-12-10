import { describe, expect, it, vi } from 'vitest';
import { render } from '../../testing/render';
import { ChartLayerPanelComponent } from './chart-layer-panel.component';

describe('ChartLayerPanelComponent', () => {
  const inputs = { layers: new Set(['trades']), panes: new Set<string>(), hasRun: true };
  it('hiện một công tắc cho mỗi lớp và mỗi ngăn phụ', () => {
    const { el } = render(ChartLayerPanelComponent, inputs);
    expect(el.querySelectorAll('app-toggle-switch').length).toBeGreaterThanOrEqual(4);
  });
  it('lớp "trades" bị khoá khi chưa chọn run, mở khi đã có run', () => {
    const disabledCount = (hasRun: boolean) => render(ChartLayerPanelComponent, { ...inputs, hasRun }).el.querySelectorAll('.app-field--disabled').length;
    expect(disabledCount(false)).toBe(disabledCount(true) + 1);
  });
});
