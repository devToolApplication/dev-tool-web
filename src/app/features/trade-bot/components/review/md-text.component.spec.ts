import { describe, expect, it, vi } from 'vitest';
import { render } from '../../testing/render';
import { MdTextComponent } from './md-text.component';

describe('MdTextComponent', () => {
  it('dựng đoạn, danh sách, in đậm, mã và khối mã từ markdown rút gọn', () => {
    const { el } = render(MdTextComponent, { source: 'Đoạn **đậm** và `mã`\n\n- một\n- hai\n\n```\nkhối\n```' });
    expect(el.querySelector('strong')?.textContent).toBe('đậm');
    expect(el.querySelector('code.md__code')?.textContent).toBe('mã');
    expect(el.querySelectorAll('li').length).toBe(2);
    expect(el.querySelector('pre code')?.textContent).toContain('khối');
  });
  it('nguồn rỗng hoặc null → không có nội dung', () => {
    expect(render(MdTextComponent, { source: null }).el.textContent?.trim()).toBe('');
  });
  it('không dựng HTML từ nguồn (chống chèn thẻ)', () => {
    const { el } = render(MdTextComponent, { source: '<img src=x onerror=alert(1)>' });
    expect(el.querySelector('img')).toBeNull();
  });
});
