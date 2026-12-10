import { describe, expect, it, vi } from 'vitest';
import { render } from '../../../testing/render';
import { ResyncDialog } from './resync.dialog';

type I = { from: { set(v: string): void }; touched: { set(v: boolean): void }; shownError(): string | null };

describe('ResyncDialog', () => {
  it('ngày sai định dạng chỉ báo lỗi sau khi người dùng chạm vào', () => {
    const { c } = render(ResyncDialog, { visible: true });
    const i = c as unknown as I;
    i.from.set('2024-13-40');
    expect(i.shownError()).toBeNull();
    i.touched.set(true);
    expect(i.shownError()).toBeTruthy();
  });
  it('mở lại hộp thoại → ô ngày và trạng thái đã chạm được đặt lại', () => {
    const { f, c } = render(ResyncDialog, { visible: true });
    const i = c as unknown as I;
    i.from.set('abc');
    i.touched.set(true);
    f.componentRef.setInput('visible', false);
    f.detectChanges();
    f.componentRef.setInput('visible', true);
    f.detectChanges();
    expect(i.shownError()).toBeNull();
  });
});
