import { describe, expect, it } from 'vitest';
import { toRun } from '../../../models/run/run.mapper';
import type { CompareSide } from '../../../stores/compare.store';
import { render } from '../../../testing/render';
import { CompareRunColumnComponent } from './run-column.component';

const side = (): CompareSide => ({ run: toRun({ runId: 'r1', setupCode: 'S1', version: 2, mode: 'WALK_FORWARD', status: 'DONE', pass: true, checks: [] }), spec: null, review: null });
const metrics = [{ key: 'cagr', labelKey: 'tradeBot.metric.cagrPct', format: 'percent' as const, a: 10, b: 14, delta: 4, betterWhen: 'higher' as const }];

describe('CompareRunColumnComponent', () => {
  it('hiện tên run, liên kết báo cáo và chỉ số của phía đã chọn', () => {
    const a = render(CompareRunColumnComponent, { label: 'A', side: side(), metrics, which: 'a' }).el;
    expect(a.textContent).toContain('S1 v2 · r1');
    expect(a.querySelector('a.lnk')?.getAttribute('href')).toContain('r1');
    expect(a.querySelector('dd')?.textContent).toContain('10');
    const b = render(CompareRunColumnComponent, { label: 'B', side: side(), metrics, which: 'b' }).el;
    expect(b.querySelector('dd')?.textContent).toContain('14');
  });
  it('chỉ cột B hiện chênh lệch (showDelta)', () => {
    expect(render(CompareRunColumnComponent, { label: 'A', side: side(), metrics }).el.querySelector('tb-metric-delta')).toBeNull();
    expect(render(CompareRunColumnComponent, { label: 'B', side: side(), metrics, which: 'b', showDelta: true }).el.querySelector('tb-metric-delta')).not.toBeNull();
  });
});
