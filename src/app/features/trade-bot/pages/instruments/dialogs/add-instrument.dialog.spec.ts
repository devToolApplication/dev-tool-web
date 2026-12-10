import { describe, expect, it, vi } from 'vitest';
import { render } from '../../../testing/render';
import { AddInstrumentDialog } from './add-instrument.dialog';

type I = { symbol: { set(v: string): void }; shownError(): string | null; submit(): void };

describe('AddInstrumentDialog', () => {
  it('mã sai → hiện lỗi tại ô và không phát confirm', () => {
    const { c } = render(AddInstrumentDialog, { visible: true });
    const fn = vi.fn();
    c.confirm.subscribe(fn);
    const i = c as unknown as I;
    expect(i.shownError()).toBeNull();
    i.symbol.set('btc usdt!');
    i.submit();
    expect(i.shownError()).toBeTruthy();
    expect(fn).not.toHaveBeenCalled();
  });
  it('mã hợp lệ → phát confirm viết hoa; lỗi từ máy chủ ưu tiên hiển thị', () => {
    const { f, c } = render(AddInstrumentDialog, { visible: true });
    const fn = vi.fn();
    c.confirm.subscribe(fn);
    const i = c as unknown as I;
    i.symbol.set(' btcusdt ');
    i.submit();
    expect(fn).toHaveBeenCalledWith('BTCUSDT');
    f.componentRef.setInput('serverError', 'Đã tồn tại');
    f.detectChanges();
    expect(i.shownError()).toBe('Đã tồn tại');
  });
});
