import { describe, expect, it, vi } from 'vitest';
import { render } from '../../../testing/render';
import type { Instrument } from '../../../models/instrument/instrument.model';
import { ResyncDialog } from './resync.dialog';

type I = { from: { set(v: Date | null): void }; touched: { set(v: boolean): void }; shownError(): string | null; submit(id: string): void; pickPreset(months: number): void };
const inst = { id: 'BINANCE_UM:BTCUSDT', symbol: 'BTCUSDT' } as Instrument;

describe('ResyncDialog', () => {
  it('chưa chọn ngày chỉ báo lỗi sau khi người dùng chạm vào', () => {
    const { c } = render(ResyncDialog, { visible: true, instrument: inst });
    const i = c as unknown as I;
    expect(i.shownError()).toBeNull();
    i.touched.set(true);
    expect(i.shownError()).toBe('tradeBot.instruments.fromRequired');
  });

  it('ngày ở tương lai bị chặn và không phát confirm', () => {
    const { c } = render(ResyncDialog, { visible: true, instrument: inst });
    const fn = vi.fn();
    c.confirm.subscribe(fn);
    const i = c as unknown as I;
    const tomorrow = new Date();
    tomorrow.setDate(tomorrow.getDate() + 1);
    i.from.set(tomorrow);
    i.submit(inst.id);
    expect(i.shownError()).toBe('tradeBot.instruments.fromFuture');
    expect(fn).not.toHaveBeenCalled();
  });

  it('chọn ngày bằng date-picker, không còn ô gõ ngày; submit phát from dạng YYYY-MM-DD', () => {
    const { f, c, el } = render(ResyncDialog, { visible: true, instrument: inst });
    f.detectChanges();
    expect(document.body.querySelector('app-date-picker')).not.toBeNull();
    expect(document.body.querySelector('input[placeholder="YYYY-MM-DD"]')).toBeNull();
    const fn = vi.fn();
    c.confirm.subscribe(fn);
    (c as unknown as I).from.set(new Date(2026, 2, 1, 0, 30));
    (c as unknown as I).submit(inst.id);
    expect(fn).toHaveBeenCalledWith({ id: inst.id, from: '2026-03-01' });
    expect(el).toBeTruthy();
  });

  it('bấm nút nhanh 3 tháng chọn đúng ngày 3 tháng trước', () => {
    const { c } = render(ResyncDialog, { visible: true, instrument: inst });
    const fn = vi.fn();
    c.confirm.subscribe(fn);
    const i = c as unknown as I;
    i.pickPreset(3);
    i.submit(inst.id);
    const expected = new Date();
    expected.setMonth(expected.getMonth() - 3);
    const got = fn.mock.calls[0][0].from as string;
    expect(Math.abs(Date.parse(`${got}T00:00:00`) - new Date(expected.getFullYear(), expected.getMonth(), expected.getDate()).getTime())).toBeLessThanOrEqual(3 * 86_400_000);
  });

  it('mở lại hộp thoại → ngày và trạng thái đã chạm được đặt lại', () => {
    const { f, c } = render(ResyncDialog, { visible: true, instrument: inst });
    const i = c as unknown as I;
    i.from.set(new Date(2026, 0, 1));
    i.touched.set(true);
    f.componentRef.setInput('visible', false);
    f.detectChanges();
    f.componentRef.setInput('visible', true);
    f.detectChanges();
    expect(i.shownError()).toBeNull();
  });
});
