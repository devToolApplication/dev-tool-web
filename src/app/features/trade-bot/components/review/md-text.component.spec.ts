import { describe, expect, it } from 'vitest';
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

describe('MdTextComponent: tiêu đề và bảng', () => {
  it('dựng h4/h5 và <table> thay vì chữ thô', () => {
    const { el } = render(MdTextComponent, { source: '## Tiêu đề\n\n| Chỉ số | A |\n|---|---:|\n| cagr | 1 |\n\n### Mục' });
    expect(el.querySelector('h4')?.textContent).toBe('Tiêu đề');
    expect(el.querySelector('h5')?.textContent).toBe('Mục');
    expect([...el.querySelectorAll('th')].map((x) => x.textContent)).toEqual(['Chỉ số', 'A']);
    expect([...el.querySelectorAll('td')].map((x) => x.textContent)).toEqual(['cagr', '1']);
    expect(el.textContent).not.toContain('|---');
  });
});
