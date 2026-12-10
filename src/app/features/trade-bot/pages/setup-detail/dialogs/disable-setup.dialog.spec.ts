import { describe, expect, it, vi } from 'vitest';
import { render } from '../../../testing/render';
import { DisableSetupDialog } from './disable-setup.dialog';

type I = { reason: { set(v: string): void }; canSubmit(): boolean; submit(): void };

describe('DisableSetupDialog', () => {
  it('thiếu lý do → không gửi; có lý do → phát confirm đã cắt khoảng trắng', () => {
    const { c } = render(DisableSetupDialog, { visible: true });
    const fn = vi.fn();
    c.confirm.subscribe(fn);
    const i = c as unknown as I;
    i.reason.set('  ');
    i.submit();
    expect(fn).not.toHaveBeenCalled();
    i.reason.set(' Hết hiệu lực ');
    i.submit();
    expect(fn).toHaveBeenCalledWith('Hết hiệu lực');
  });
  it('đang lưu → khoá nút gửi', () => {
    const { c } = render(DisableSetupDialog, { visible: true, saving: true });
    (c as unknown as I).reason.set('x');
    expect((c as unknown as I).canSubmit()).toBe(false);
  });
});
