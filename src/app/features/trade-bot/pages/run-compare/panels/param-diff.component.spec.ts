import { describe, expect, it } from 'vitest';
import { render } from '../../../testing/render';
import { CompareParamDiffComponent } from './param-diff.component';

const rows = [
  { path: 'sl.atr', a: '1.5', b: '2', changed: true },
  { path: 'tf', a: 'H4', b: 'H4', changed: false },
];

describe('CompareParamDiffComponent', () => {
  it('đếm số tham số khác nhau và dựng bảng app-table', () => {
    const { el } = render(CompareParamDiffComponent, { rows });
    expect(el.querySelector('app-table')).not.toBeNull();
    expect(el.querySelector('.sub')?.textContent).toContain('1');
  });
  it('không có tham số → báo trống, không dựng bảng', () => {
    const { el } = render(CompareParamDiffComponent, { rows: [] });
    expect(el.querySelector('app-table')).toBeNull();
  });
  it('nút xem JSON bị khoá khi cả hai spec đều trống', () => {
    const none = render(CompareParamDiffComponent, { rows });
    const withSpec = render(CompareParamDiffComponent, { rows, specA: { a: 1 }, specB: { a: 2 } });
    expect(none.el.querySelector('.top app-button button')?.hasAttribute('disabled')).toBe(true);
    expect(withSpec.el.querySelector('.top app-button button')?.hasAttribute('disabled')).toBe(false);
  });
});
