import { describe, expect, it, vi } from 'vitest';
import { render } from '../../../testing/render';
import type { Instrument } from '../../../models/instrument/instrument.model';
import { EditFeesDialog } from './edit-fees.dialog';

type I = { fee: { set(v: number | null): void }; slip: () => number | null; tags: () => string; valid(): boolean; submit(id: string): void };
const coin = { id: 'i1', symbol: 'BTCUSDT', feePct: 0.04, slippagePct: 0.02, tags: ['major', 'liquid'] } as unknown as Instrument;

describe('EditFeesDialog', () => {
  it('mở với một coin → form nạp phí, trượt giá và thẻ của coin đó', () => {
    const { c } = render(EditFeesDialog, { visible: true, instrument: coin });
    const i = c as unknown as I;
    expect(i.slip()).toBe(0.02);
    expect(i.tags()).toBe('major, liquid');
  });
  it('phí ngoài khoảng → không hợp lệ, không phát confirm; hợp lệ → phát kèm thẻ đã tách', () => {
    const { c } = render(EditFeesDialog, { visible: true, instrument: coin });
    const i = c as unknown as I;
    const fn = vi.fn();
    c.confirm.subscribe(fn);
    i.fee.set(99);
    expect(i.valid()).toBe(false);
    i.submit('i1');
    expect(fn).not.toHaveBeenCalled();
    i.fee.set(0.05);
    i.submit('i1');
    expect(fn).toHaveBeenCalledWith({ id: 'i1', fees: { feePct: 0.05, slippagePct: 0.02, tags: ['major', 'liquid'] } });
  });
});
