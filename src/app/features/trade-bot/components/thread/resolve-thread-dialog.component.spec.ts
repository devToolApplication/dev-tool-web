import { describe, expect, it, vi } from 'vitest';
import { render } from '../../testing/render';
import { ResolveThreadDialogComponent } from './resolve-thread-dialog.component';

type Internals = { conclusion: { set(v: string): void }; canSubmit(): boolean; submit(): void };

describe('ResolveThreadDialogComponent', () => {
  it('kết luận rỗng → không gửi; có kết luận → phát confirm đã cắt khoảng trắng', () => {
    const { c } = render(ResolveThreadDialogComponent, { visible: true });
    const fn = vi.fn();
    c.confirm.subscribe(fn);
    const i = c as unknown as Internals;
    i.conclusion.set('   ');
    i.submit();
    expect(fn).not.toHaveBeenCalled();
    i.conclusion.set('  Chốt  ');
    i.submit();
    expect(fn).toHaveBeenCalledWith('Chốt');
  });
  it('đang lưu → không gửi lại', () => {
    const { c } = render(ResolveThreadDialogComponent, { visible: true, saving: true });
    const i = c as unknown as Internals;
    i.conclusion.set('x');
    expect(i.canSubmit()).toBe(false);
  });
});
