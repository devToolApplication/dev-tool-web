import { describe, expect, it } from 'vitest';
import { toSetupRow } from '../../../models/setup/setup.mapper';
import { render } from '../../../testing/render';
import { DeltaCellComponent } from './delta-cell.component';

const row = (over: Record<string, unknown> = {}) => toSetupRow({ code: 'SELL_A', side: 'SELL', status: 'APPROVED', approvedVersion: 5, latestVersion: 6, ...over });
const renderCell = (cmp: typeof DeltaCellComponent, r: ReturnType<typeof row>): HTMLElement => render(cmp, { row: r }).el;

describe('DeltaCellComponent', () => {
  it('không có run → "—"; run đầu tiên → "lần đầu"; có run trước → hai chỉ số', () => {
    expect(renderCell(DeltaCellComponent, row()).textContent?.trim()).toBe('—');
    expect(renderCell(DeltaCellComponent, row({ latestRun: { runId: 'r1', status: 'DONE', deltaVsPrevious: null } })).querySelector('tb-metric-delta')).toBeNull();
    const withDelta = renderCell(DeltaCellComponent, row({ latestRun: { runId: 'r1', status: 'DONE', deltaVsPrevious: { cagrPct: 2, maxDrawdownPct: -1 } } }));
    expect(withDelta.querySelectorAll('tb-metric-delta')).toHaveLength(2);
  });
});
