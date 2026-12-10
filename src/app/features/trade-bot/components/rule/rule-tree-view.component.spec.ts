import { describe, expect, it, vi } from 'vitest';
import { render } from '../../testing/render';
import { RuleTreeViewComponent } from './rule-tree-view.component';

describe('RuleTreeViewComponent', () => {
  it('dựng cây khoá/giá trị theo độ sâu', () => {
    const { el } = render(RuleTreeViewComponent, { value: { all_of: [{ evaluator: 'zone_touch' }], tf: 'H4' } });
    expect(el.querySelector('ul[role="tree"]')).not.toBeNull();
    expect(el.textContent).toContain('zone_touch');
    expect(el.textContent).toContain('H4');
  });
  it('không có giá trị → hiện trạng thái trống', () => {
    const { el } = render(RuleTreeViewComponent, { value: null });
    expect(el.querySelector('ul')).toBeNull();
    expect(el.querySelector('.empty')).not.toBeNull();
  });
});
