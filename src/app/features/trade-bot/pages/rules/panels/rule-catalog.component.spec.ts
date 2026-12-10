import { describe, expect, it } from 'vitest';
import { render } from '../../../testing/render';
import { RuleCatalogComponent } from './rule-catalog.component';

const entry = (evaluator: string, withParams = true) => ({ evaluator, concept: 'zone', description: `Mô tả ${evaluator}`, params: withParams ? [{ name: 'lookback', min: 1, max: null, default: 20 }] : [], facts: ['close'] });

describe('RuleCatalogComponent', () => {
  it('mỗi evaluator một thẻ, có tham số với giới hạn và mặc định', () => {
    const { el } = render(RuleCatalogComponent, { entries: [entry('zone_touch'), entry('volume_spike', false)] });
    expect(el.querySelectorAll('section.card').length).toBe(2);
    expect(el.textContent).toContain('lookback: 1 … +∞');
    expect(el.textContent).toContain('20');
  });
  it('đang tải → khung chờ; lỗi → trạng thái lỗi', () => {
    expect(render(RuleCatalogComponent, { entries: [], loading: true }).el.querySelector('app-skeleton-card')).not.toBeNull();
    expect(render(RuleCatalogComponent, { entries: [], error: 'Hỏng' }).el.querySelector('app-error-state')).not.toBeNull();
  });
});
