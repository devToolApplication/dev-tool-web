import { describe, expect, it } from 'vitest';
import { render } from '../../../testing/render';
import { RuleCatalogComponent } from './rule-catalog.component';

const entry = (evaluator: string, withParams = true) => ({ evaluator, concept: 'zone', description: `Mô tả ${evaluator}`, params: withParams ? [{ name: 'lookback', kind: 'number' as const, min: 1, max: null, step: null, values: [], default: 20 }] : [], facts: ['close'] });

describe('RuleCatalogComponent', () => {
  it('mỗi evaluator một thẻ, có tham số với giới hạn và mặc định', () => {
    const { el } = render(RuleCatalogComponent, { entries: [entry('zone_touch'), entry('volume_spike', false)] });
    expect(el.querySelectorAll('section.card').length).toBe(2);
    expect(el.textContent).toContain('lookback: 1 … +∞');
    expect(el.textContent).toContain('20');
  });
  it('tham số chọn một hiện các giá trị cho phép thay vì −∞ … +∞', () => {
    const choice = { name: 'sweepClose', kind: 'choice' as const, min: null, max: null, step: null, values: ['INSIDE', 'OUTSIDE'], default: 'INSIDE' };
    const { el } = render(RuleCatalogComponent, { entries: [{ ...entry('liq'), params: [choice] }] });
    expect(el.textContent).toContain('sweepClose: INSIDE | OUTSIDE');
    expect(el.textContent).not.toContain('−∞');
  });
  it('danh sách mặc định chọn đủ thì ghi tất cả; số có bước', () => {
    const list = { name: 'hoursUtc', kind: 'list' as const, min: 0, max: 23, step: null, values: [], default: Array.from({ length: 24 }, (_, i) => i) };
    const num = { name: 'minSweepAtr', kind: 'number' as const, min: 0.05, max: 1, step: 0.05, values: [], default: 0.1 };
    const { el } = render(RuleCatalogComponent, { entries: [{ ...entry('liq'), params: [list, num] }] });
    expect(el.textContent).toContain('hoursUtc: 0 … 23');
    expect(el.textContent).not.toContain('0, 1, 2');
    expect(el.textContent).toContain('0.05 … 1');
  });
  it('tên fact giữ nguyên, không bị dịch thành "Mở"/"Đóng"', () => {
    const { el } = render(RuleCatalogComponent, { entries: [{ ...entry('x'), facts: ['open', 'close'] }] });
    const facts = Array.from(el.querySelectorAll('.fact')).map((n) => n.textContent?.trim());
    expect(facts).toEqual(['open', 'close']);
  });
  it('không mô tả thì không có đoạn mô tả rỗng', () => {
    const { el } = render(RuleCatalogComponent, { entries: [{ ...entry('x'), description: '' }] });
    expect(el.querySelectorAll('section.card p').length).toBe(0);
  });
  it('đang tải → khung chờ; lỗi → trạng thái lỗi', () => {
    expect(render(RuleCatalogComponent, { entries: [], loading: true }).el.querySelector('app-skeleton-card')).not.toBeNull();
    expect(render(RuleCatalogComponent, { entries: [], error: 'Hỏng' }).el.querySelector('app-error-state')).not.toBeNull();
  });
});
