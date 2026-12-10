import { describe, expect, it } from 'vitest';
import { toSetupRow } from '../../../models/setup/setup.mapper';
import { render } from '../../../testing/render';
import { LatestRunCellComponent } from './latest-run-cell.component';

const row = (over: Record<string, unknown> = {}) => toSetupRow({ code: 'SELL_A', side: 'SELL', status: 'APPROVED', approvedVersion: 5, latestVersion: 6, ...over });
const renderCell = (cmp: typeof LatestRunCellComponent, r: ReturnType<typeof row>): HTMLElement => render(cmp, { row: r }).el;

describe('LatestRunCellComponent', () => {
  it('chưa có run → "chưa có"; đang chạy → tiến độ; xong → verdict và check trượt', () => {
    expect(renderCell(LatestRunCellComponent, row()).querySelector('.muted')).not.toBeNull();
    expect(renderCell(LatestRunCellComponent, row({ latestRun: { runId: 'r1', status: 'RUNNING', progressPct: 40 } })).querySelector('app-progress-meter')).not.toBeNull();
    const done = renderCell(LatestRunCellComponent, row({ latestRun: { runId: 'r2', status: 'DONE', pass: false, failedChecks: [{ name: 'maxDrawdownPct', threshold: 20, actual: 24.3 }] } }));
    expect(done.querySelector('tb-verdict-badge')).not.toBeNull();
    expect(done.querySelector('.run__fail')?.textContent).toContain('24.3');
  });
});
