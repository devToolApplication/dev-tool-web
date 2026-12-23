import { describe, expect, it } from 'vitest';
import { render } from '../../../testing/render';
import { OpsSummaryComponent } from './ops-summary.component';

describe('OpsSummaryComponent', () => {
  it('không có vấn đề → báo ổn, không có danh sách', () => {
    const { el } = render(OpsSummaryComponent, { issues: [] });
    expect(el.querySelector('h2')?.textContent).toContain('Mọi thứ đang ổn');
    expect(el.querySelector('li, .box--error, .box--warning')).toBeNull();
  });
  it('có lỗi → khung đỏ; chỉ cảnh báo → khung vàng; danh sách hiện sẵn', () => {
    const err = render(OpsSummaryComponent, { issues: [{ severity: 'error', area: 'sync', message: 'Sync hỏng' }] });
    expect(err.el.querySelector('.box--error')).not.toBeNull();
    expect(err.el.querySelector('h2')?.textContent).toContain('Cần xử lý 1 việc');
    const warn = render(OpsSummaryComponent, { issues: [{ severity: 'warning', area: 'sync', message: 'Chậm' }] });
    expect(warn.el.querySelector('.box--warning')).not.toBeNull();
    expect(warn.el.querySelector('li')?.textContent).toContain('Chậm');
  });
});
