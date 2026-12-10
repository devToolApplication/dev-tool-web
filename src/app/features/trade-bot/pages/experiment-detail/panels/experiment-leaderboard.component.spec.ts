import { describe, expect, it } from 'vitest';
import { render } from '../../../testing/render';
import { ExperimentLeaderboardComponent } from './experiment-leaderboard.component';

const row = (runId: string, pass: boolean, failedChecks: string[] = []) => ({ runId, setupCode: 'S1', version: 1, mode: 'WALK_FORWARD', calmar: 1.2, cagrPct: 18, maxDrawdownPct: 12, profitablePct: 60, pass, failedChecks });

describe('ExperimentLeaderboardComponent', () => {
  it('xếp hạng theo thứ tự đưa vào, mỗi hạng liên kết tới run', () => {
    const { el } = render(ExperimentLeaderboardComponent, { rows: [row('r1', true), row('r2', false, ['maxDrawdownPct'])] });
    const ranks = [...el.querySelectorAll('a')].map((a) => a.textContent?.trim());
    expect(ranks).toContain('#1');
    expect(ranks).toContain('#2');
    expect(el.querySelector('a[href*="r1"]')).not.toBeNull();
  });
  it('run đạt hiện chip "đạt hết"; run chưa đạt hiện từng check lỗi', () => {
    const { el } = render(ExperimentLeaderboardComponent, { rows: [row('r1', true), row('r2', false, ['maxDrawdownPct', 'totalTrades'])] });
    expect(el.querySelectorAll('app-chip').length).toBe(3);
  });
});
