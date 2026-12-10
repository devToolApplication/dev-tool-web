import { describe, expect, it, vi } from 'vitest';
import { render } from '../../testing/render';
import { EvidenceChipComponent } from './evidence-chip.component';

const ev = (type: string, count: number | null, params: Record<string, string | number> = {}) => ({ type, label: 'Nhãn', count, params });

describe('EvidenceChipComponent', () => {
  it('có số lệnh → nhãn kèm số; không có → chỉ nhãn', () => {
    expect(render(EvidenceChipComponent, { evidence: ev('LOSS_GROUP', 12, { dimension: 'hour', bucket: '3' }), runId: 'r1' }).el.textContent).toContain('12');
    expect(render(EvidenceChipComponent, { evidence: ev('TRADE', null, { instrumentId: 'BTCUSDT', tradeNo: 1 }), runId: 'r1' }).el.textContent?.trim()).toBe('Nhãn');
  });
  it('bấm chip có đích → phát navigate; loại lạ (không có đích) → vô hiệu, không phát', () => {
    const ok = render(EvidenceChipComponent, { evidence: ev('WINDOW', null, { windowIndex: 2 }), runId: 'r1' });
    const fn = vi.fn();
    ok.c.navigate.subscribe(fn);
    (ok.c as unknown as { onClick(): void }).onClick();
    expect(fn).toHaveBeenCalledTimes(1);

    const bad = render(EvidenceChipComponent, { evidence: ev('UNKNOWN', null), runId: 'r1' });
    const fn2 = vi.fn();
    bad.c.navigate.subscribe(fn2);
    (bad.c as unknown as { onClick(): void }).onClick();
    expect(fn2).not.toHaveBeenCalled();
  });
});
