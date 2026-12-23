import { describe, expect, it, vi } from 'vitest';
import { render } from '../../testing/render';
import { ThreadComposerComponent } from './thread-composer.component';

const base = { anchorLabel: 'Lệnh #3' };

describe('ThreadComposerComponent', () => {
  it('không có nội dung → không gửi được; có nội dung → gửi bản đã cắt khoảng trắng', () => {
    const empty = render(ThreadComposerComponent, { ...base, body: '  ' });
    const fn = vi.fn();
    empty.c.submit.subscribe(fn);
    (empty.c as unknown as { send(): void }).send();
    expect(fn).not.toHaveBeenCalled();

    const filled = render(ThreadComposerComponent, { ...base, body: '  Vì sao lỗ?  ' });
    filled.c.submit.subscribe(fn);
    (filled.c as unknown as { send(): void }).send();
    expect(fn).toHaveBeenCalledWith('Vì sao lỗ?');
  });

  it('đang lưu → chặn gửi lặp', () => {
    const r = render(ThreadComposerComponent, { ...base, body: 'x', saving: true });
    const fn = vi.fn();
    r.c.submit.subscribe(fn);
    (r.c as unknown as { send(): void }).send();
    expect(fn).not.toHaveBeenCalled();
  });

  it('chỉ hiện ô đổi neo khi có ≥ 2 lựa chọn; hiện thông báo lưu nháp và lỗi', () => {
    expect(render(ThreadComposerComponent, { ...base }).el.querySelector('app-select')).toBeNull();
    const r = render(ThreadComposerComponent, { ...base, anchorOptions: [{ key: 'a', label: 'A' }, { key: 'b', label: 'B' }], draftSaved: true, error: 'Lỗi mạng' });
    expect(r.el.querySelector('app-select')).not.toBeNull();
    expect(r.el.querySelector('.cmp__ok[role="status"]')).not.toBeNull();
    expect(r.el.querySelector('.cmp__err[role="alert"]')?.textContent).toContain('Lỗi mạng');
  });

  it('Esc trong form chỉ rời ô nhập, không phát cancel', () => {
    const r = render(ThreadComposerComponent, { ...base, body: 'giữ nguyên' });
    const cancel = vi.fn();
    r.c.cancel.subscribe(cancel);
    r.el.querySelector('form')?.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true }));
    expect(cancel).not.toHaveBeenCalled();
  });

  it('sự kiện submit của form không nổi lên host, để cha chỉ nhận chuỗi từ output', () => {
    const r = render(ThreadComposerComponent, { ...base, body: 'x' });
    const native = vi.fn();
    r.el.addEventListener('submit', native);
    r.el.querySelector('form')?.dispatchEvent(new Event('submit', { bubbles: true, cancelable: true }));
    expect(native).not.toHaveBeenCalled();
  });
});
