import { describe, expect, it } from 'vitest';
import { toLeaderboardRows } from './experiment.mapper';

describe('toLeaderboardRows', () => {
  it('đọc {items} của BE: metrics lồng và failedChecks là đối tượng', () => {
    const rows = toLeaderboardRows({
      variantsTried: 1,
      items: [{ runId: 'r1', setupCode: 'S', setupVersion: 2, mode: 'QUICK', pass: false, metrics: { calmar: 1.5, cagrPct: 10, maxDrawdownPct: 20 }, failedChecks: [{ name: 'oosYears', threshold: 3, actual: 1 }] }],
    });
    expect(rows[0]).toMatchObject({ runId: 'r1', setupCode: 'S', version: 2, calmar: 1.5, cagrPct: 10, maxDrawdownPct: 20, pass: false, failedChecks: ['oosYears'] });
  });

  it('vẫn nhận mảng phẳng cũ và dữ liệu rỗng', () => {
    expect(toLeaderboardRows([{ runId: 'r2', calmar: 2, failedChecks: ['x'] }])[0]).toMatchObject({ runId: 'r2', calmar: 2, failedChecks: ['x'] });
    expect(toLeaderboardRows(null)).toEqual([]);
  });
});
