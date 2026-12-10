import { describe, expect, it } from 'vitest';
import { render } from '../../../testing/render';
import { OpsSummaryComponent } from './ops-summary.component';

describe('OpsSummaryComponent', () => {
  it('không có vấn đề → báo ổn, không có nút mở danh sách', () => {
    const { el } = render(OpsSummaryComponent, { issues: [] });
    expect(el.querySelector('app-button')).toBeNull();
    expect(el.querySelector('.box--error, .box--warning')).toBeNull();
  });
  it('có lỗi → khung đỏ; chỉ cảnh báo → khung vàng; bấm mở thì hiện danh sách', () => {
    const err = render(OpsSummaryComponent, { issues: [{ severity: 'error', area: 'sync', message: 'Sync hỏng' }] });
    expect(err.el.querySelector('.box--error')).not.toBeNull();
    const warn = render(OpsSummaryComponent, { issues: [{ severity: 'warning', area: 'sync', message: 'Chậm' }] });
    expect(warn.el.querySelector('.box--warning')).not.toBeNull();
    expect(warn.el.querySelectorAll('li').length).toBe(0);
    (warn.el.querySelector('app-button button') as HTMLElement).click();
    warn.f.detectChanges();
    expect(warn.el.querySelectorAll('li').length).toBe(1);
    expect(warn.el.textContent).toContain('Chậm');
  });
});
