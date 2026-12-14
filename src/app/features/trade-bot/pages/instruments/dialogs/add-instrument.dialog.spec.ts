import { describe, expect, it, vi } from 'vitest';
import { render } from '../../../testing/render';
import { AddInstrumentDialog } from './add-instrument.dialog';

type I = { symbol: { set(v: string): void }; shownError(): string | null; canSubmit(): boolean; submit(): void; touched: { set(v: boolean): void } };
const OPTIONS = ['BNBUSDT', 'SOLUSDT'];

describe('AddInstrumentDialog', () => {
  it('giá trị không nằm trong danh sách → khoá nút Thêm, hiện lỗi chọn từ danh sách và không phát confirm', () => {
    const { c } = render(AddInstrumentDialog, { visible: true, options: OPTIONS });
    const fn = vi.fn();
    c.confirm.subscribe(fn);
    const i = c as unknown as I;
    expect(i.shownError()).toBeNull();
    i.symbol.set('btc usdt!');
    i.touched.set(true);
    i.submit();
    expect(i.canSubmit()).toBe(false);
    expect(i.shownError()).toBe('tradeBot.instruments.symbolPick');
    expect(fn).not.toHaveBeenCalled();
  });

  it('chọn một mã trong danh sách → mở khoá nút và phát confirm đúng mã in hoa', () => {
    const { f, c } = render(AddInstrumentDialog, { visible: true, options: OPTIONS });
    const fn = vi.fn();
    c.confirm.subscribe(fn);
    const i = c as unknown as I;
    i.symbol.set(' solusdt ');
    expect(i.canSubmit()).toBe(true);
    i.submit();
    expect(fn).toHaveBeenCalledWith('SOLUSDT');
    f.componentRef.setInput('serverError', 'Đã tồn tại');
    f.detectChanges();
    expect(i.shownError()).toBe('Đã tồn tại');
  });

  it('gõ vào ô phát sự kiện search với nội dung đang gõ', () => {
    const { c } = render(AddInstrumentDialog, { visible: true, options: OPTIONS });
    const fn = vi.fn();
    c.search.subscribe(fn);
    (c as unknown as { onType(v: string | null): void }).onType('sol');
    expect(fn).toHaveBeenCalledWith('sol');
  });

  it('loadError → hiện trạng thái lỗi với nút thử lại và khoá nút Thêm dù có gõ mã', () => {
    const { f, c, el } = render(AddInstrumentDialog, { visible: true, options: OPTIONS, loadError: 'Binance lỗi' });
    const retry = vi.fn();
    c.retry.subscribe(retry);
    const i = c as unknown as I;
    i.symbol.set('SOLUSDT');
    f.detectChanges();
    expect(i.canSubmit()).toBe(false);
    expect(document.body.textContent).toContain('Binance lỗi');
    (c as unknown as { onRetry(): void }).onRetry();
    expect(retry).toHaveBeenCalled();
    expect(el).toBeTruthy();
  });

  it('đổi nguồn → xoá mã đã gõ và phát sourceChange với nguồn mới', () => {
    const { c } = render(AddInstrumentDialog, { visible: true, options: OPTIONS });
    const fn = vi.fn();
    c.sourceChange.subscribe(fn);
    const i = c as unknown as I;
    i.symbol.set('SOLUSDT');
    (c as unknown as { onSource(v: string | null): void }).onSource('OANDA');
    expect(fn).toHaveBeenCalledWith('OANDA');
    expect((c as unknown as { symbol(): string }).symbol()).toBe('');
  });

  it('nguồn không hợp lệ bị bỏ qua, không phát sourceChange', () => {
    const { c } = render(AddInstrumentDialog, { visible: true, options: OPTIONS });
    const fn = vi.fn();
    c.sourceChange.subscribe(fn);
    (c as unknown as { onSource(v: string | null): void }).onSource('KRAKEN');
    expect(fn).not.toHaveBeenCalled();
  });
});
