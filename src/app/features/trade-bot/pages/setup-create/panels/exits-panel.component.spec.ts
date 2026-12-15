import { describe, expect, it } from 'vitest';
import type { ExitTypes } from '../../../models/setup/exit-types.model';
import { emptyDraft } from '../../../models/setup/setup-draft.model';
import { render } from '../../../testing/render';
import { ExitsPanelComponent } from './exits-panel.component';

const b = (min: number | null, max: number | null, step: number | null = null) => ({ min, max, step, values: [] });
const types: ExitTypes = {
  stopLoss: [{ type: 'ATR', params: { atrMult: b(0.5, 5, 0.1) } }, { type: 'SWING', params: { lookbackBars: b(1, 50, 1) } }],
  takeProfit: [{ type: 'RR', params: { ratio: b(0.5, 10) } }],
  timeExit: { type: 'BARS', params: { maxBars: b(1, 500, 1) } },
  guards: { minRr: b(0.5, 10), maxSlAtr: b(0.1, 20) },
  entry: 'NEXT_OPEN',
};
const make = (draft = emptyDraft()) => render(ExitsPanelComponent, { draft, exitTypes: types });

describe('ExitsPanelComponent', () => {
  it('chưa chọn loại SL/TP thì chưa có trường tham số của chúng', () => {
    const { el } = make();
    expect(el.querySelectorAll('[data-section="stopLoss"] tb-param-field')).toHaveLength(0);
  });

  it('đổi loại SL thì đổi bộ trường theo exit-types', () => {
    const { f, c, el } = make({ ...emptyDraft(), stopLoss: { type: 'ATR' } });
    expect(el.querySelector('[data-section="stopLoss"]')!.textContent).toContain('atrMult');
    f.componentRef.setInput('draft', { ...emptyDraft(), stopLoss: { type: 'SWING' } });
    f.detectChanges();
    const text = el.querySelector('[data-section="stopLoss"]')!.textContent;
    expect(text).toContain('lookbackBars');
    expect(text).not.toContain('atrMult');
    expect(c).toBeTruthy();
  });

  it('chọn loại phát draftChange với khối chỉ có type', () => {
    const { c } = make({ ...emptyDraft(), stopLoss: { type: 'ATR', atrMult: 2 } });
    const seen: { stopLoss: unknown }[] = [];
    c.draftChange.subscribe((d) => seen.push(d));
    c.setType('stopLoss', 'SWING');
    c.setType('stopLoss', null);
    expect(seen.map((d) => d.stopLoss)).toEqual([{ type: 'SWING' }, null]);
  });

  it('sửa tham số, timeExit và guards phát draftChange', () => {
    const { c } = make({ ...emptyDraft(), takeProfit: { type: 'RR' } });
    const seen: Record<string, unknown>[] = [];
    c.draftChange.subscribe((d) => seen.push({ ...d }));
    c.setParam('takeProfit', 'ratio', 2);
    c.setParam('timeExit', 'maxBars', 48);
    c.setParam('guards', 'minRr', 1.5);
    expect(seen[0]['takeProfit']).toEqual({ type: 'RR', ratio: 2 });
    expect(seen[1]['timeExit']).toEqual({ maxBars: 48 });
    expect(seen[2]['guards']).toEqual({ minRr: 1.5 });
  });

  it('guards hiện biên min/max', () => {
    const { el } = make();
    expect(el.querySelector('[data-section="guards"]')!.textContent).toContain('0.5 – 10');
  });

  it('lỗi cấp khối (vd stopLoss bắt buộc) hiện ngay dưới tiêu đề khối', () => {
    const { el } = render(ExitsPanelComponent, { draft: emptyDraft(), exitTypes: types, issues: { stopLoss: 'Stop-loss specification is required' } });
    expect(el.querySelector('[data-section="stopLoss"] [role="alert"]')?.textContent).toContain('Stop-loss specification is required');
    expect(el.querySelector('[data-section="takeProfit"] [role="alert"]')).toBeNull();
  });
});
