import { describe, expect, it, vi } from 'vitest';
import type { Rule } from '../../../models/rule/rule.model';
import { render } from '../../../testing/render';
import { RuleListComponent } from './rule-list.component';

const rule = (code: string, over: Partial<Rule> = {}) => ({ code, name: `Rule ${code}`, concepts: ['trend'], evaluator: 'zone_touch', version: 2, status: 'ACTIVE', setupCount: 3, spec: {}, ...over }) as Rule;
const key = (el: HTMLElement, k: string) => el.querySelector('ul')?.dispatchEvent(new KeyboardEvent('keydown', { key: k, bubbles: true, cancelable: true }));

describe('RuleListComponent', () => {
  it('mỗi rule một mục (listbox/option) và đánh dấu mục được chọn', () => {
    const { el } = render(RuleListComponent, { rules: [rule('R1'), rule('R2')], selectedCode: 'R2' });
    expect(el.querySelector('ul[role="listbox"]')).not.toBeNull();
    expect(el.querySelectorAll('li[role="option"]').length).toBe(2);
    expect(el.querySelector('#tb-rule-R2')?.getAttribute('aria-selected')).toBe('true');
    expect(el.querySelector('#tb-rule-R1')?.getAttribute('aria-selected')).toBe('false');
  });
  it('phím mũi tên đổi mục (step), Enter chọn mục đang trỏ (pick)', () => {
    const r = render(RuleListComponent, { rules: [rule('R1'), rule('R2')], activeIndex: 1 });
    const step = vi.fn();
    const pick = vi.fn();
    r.c.step.subscribe(step);
    r.c.pick.subscribe(pick);
    key(r.el, 'ArrowDown');
    key(r.el, 'ArrowUp');
    key(r.el, 'Enter');
    expect(step.mock.calls).toEqual([[1], [-1]]);
    expect(pick).toHaveBeenCalledWith('R2');
  });
  it('rỗng → báo trống; lỗi → trạng thái lỗi có thử lại', () => {
    expect(render(RuleListComponent, { rules: [] }).el.querySelector('.empty')).not.toBeNull();
    const r = render(RuleListComponent, { rules: [], error: 'Hỏng' });
    expect(r.el.querySelector('app-error-state')).not.toBeNull();
  });
});
