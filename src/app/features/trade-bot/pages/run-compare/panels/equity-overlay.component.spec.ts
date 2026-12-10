import { describe, expect, it } from 'vitest';
import { render } from '../../../testing/render';
import { CompareEquityOverlayComponent } from './equity-overlay.component';

describe('CompareEquityOverlayComponent', () => {
  it('không có chuỗi → báo trống, không dựng biểu đồ', () => {
    const { el } = render(CompareEquityOverlayComponent, { series: [] });
    expect(el.querySelector('.empty')).not.toBeNull();
    expect(el.querySelector('app-line-chart')).toBeNull();
  });
  it('có chuỗi → dựng biểu đồ chồng hai đường', () => {
    const { el } = render(CompareEquityOverlayComponent, { series: [{ id: 'a', label: 'A', tone: 'primary', points: [{ time: 1, value: 1 }] }] });
    expect(el.querySelector('app-line-chart')).not.toBeNull();
  });
});
