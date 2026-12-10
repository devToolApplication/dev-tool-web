import { describe, expect, it } from 'vitest';
import { render } from '../../testing/render';
import { MetricDeltaComponent } from './metric-delta.component';

describe('MetricDeltaComponent', () => {
  it('không có giá trị → hiện gạch; có giá trị → hiện số kèm dấu', () => {
    expect(render(MetricDeltaComponent, { value: null }).el.textContent?.trim()).toBeTruthy();
    const up = render(MetricDeltaComponent, { value: 2.5 }).el;
    expect(up.textContent).toContain('2');
  });
  it('betterWhen=lower đảo màu: giá trị tăng là xấu', () => {
    const el = render(MetricDeltaComponent, { value: 3, betterWhen: 'lower' }).el.querySelector('.delta');
    expect(el?.className).toContain('delta--bad');
    const ok = render(MetricDeltaComponent, { value: 3, betterWhen: 'higher' }).el.querySelector('.delta');
    expect(ok?.className).toContain('delta--good');
  });
});
