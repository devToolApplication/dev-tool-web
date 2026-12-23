import { describe, expect, it, vi } from 'vitest';
import { render } from '../../../testing/render';
import type { Instrument } from '../../../models/instrument/instrument.model';
import { EditFeesDialog } from './edit-fees.dialog';

type I = { fee: { set(v: number | null): void }; slip: () => number | null; tags: () => string[]; onTags(v: string[] | null): void; valid(): boolean; submit(id: string): void };
const coin = { id: 'i1', symbol: 'BTCUSDT', feePct: 0.04, slippagePct: 0.02, tags: ['major', 'liquid'] } as unknown as Instrument;

describe('EditFeesDialog', () => {
  it('mở với một coin → form nạp phí, trượt giá và thẻ của coin đó', () => {
    const { c } = render(EditFeesDialog, { visible: true, instrument: coin });
    const i = c as unknown as I;
    expect(i.slip()).toBe(0.02);
    expect(i.tags()).toEqual(['major', 'liquid']);
    expect(document.body.querySelector('app-input-multi')).not.toBeNull();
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
  it('thêm tag mới bằng chip được đưa vào confirm', () => {
    const { c } = render(EditFeesDialog, { visible: true, instrument: coin });
    const i = c as unknown as I;
    const fn = vi.fn();
    c.confirm.subscribe(fn);
    i.onTags(['major', 'liquid', 'alt']);
    i.submit('i1');
    expect(fn).toHaveBeenCalledWith({ id: 'i1', fees: { feePct: 0.04, slippagePct: 0.02, tags: ['major', 'liquid', 'alt'] } });
  });
  it('không giữ tag trùng, rỗng hoặc chỉ có khoảng trắng; cắt khoảng trắng hai đầu', () => {
    const { c } = render(EditFeesDialog, { visible: true, instrument: coin });
    const i = c as unknown as I;
    i.onTags(['a', ' a ', '', '   ', 'b ']);
    expect(i.tags()).toEqual(['a', 'b']);
    i.onTags(null);
    expect(i.tags()).toEqual([]);
  });
  it('tagOptions truyền xuống ô chip làm gợi ý', () => {
    const { f, c } = render(EditFeesDialog, { visible: true, instrument: coin, tagOptions: ['major', 'alt'] });
    f.detectChanges();
    expect((c as unknown as { tagSelectOptions(): { label: string; value: string }[] }).tagSelectOptions()).toEqual([
      { label: 'major', value: 'major' },
      { label: 'alt', value: 'alt' },
    ]);
  });
});

describe('EditFeesDialog: nhãn nút lưu', () => {
  it('ghi "Lưu", không phải "Lưu thành bản nháp mới"', () => {
    render(EditFeesDialog, { visible: true, instrument: coin });
    const labels = [...document.body.querySelectorAll('.dlg__actions button')].map((b) => b.textContent?.trim());
    expect(labels).toContain('Lưu');
    expect(labels.join()).not.toContain('bản nháp');
  });
});
