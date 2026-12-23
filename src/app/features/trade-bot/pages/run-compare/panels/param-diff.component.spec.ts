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
  it('mặc định chỉ hiện dòng khác; bấm "Xem tất cả" hiện đủ', () => {
    const r = render(CompareParamDiffComponent, { rows });
    expect(r.el.querySelectorAll('.tbl__body .tbl__row').length).toBe(1);
    (r.el.querySelector('[data-action="all"] button') as HTMLButtonElement).click();
    r.f.detectChanges();
    expect(r.el.querySelectorAll('.tbl__body .tbl__row').length).toBe(2);
  });
  it('không có tham số → báo trống, không dựng bảng', () => {
    const { el } = render(CompareParamDiffComponent, { rows: [] });
    expect(el.querySelector('app-table')).toBeNull();
  });
  it('nút xem JSON bị khoá khi cả hai spec đều trống', () => {
    const none = render(CompareParamDiffComponent, { rows });
    const withSpec = render(CompareParamDiffComponent, { rows, specA: { a: 1 }, specB: { a: 2 } });
    expect(none.el.querySelector('[data-action="json"] button')?.hasAttribute('disabled')).toBe(true);
    expect(withSpec.el.querySelector('[data-action="json"] button')?.hasAttribute('disabled')).toBe(false);
  });
});
