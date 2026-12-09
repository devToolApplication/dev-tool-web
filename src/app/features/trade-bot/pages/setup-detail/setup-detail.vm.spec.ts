import { describe, expect, it } from 'vitest';
import { eligibleApproveRuns, toVersionTimelineVm } from './setup-detail.vm';
import type { Run } from '../../models/run/run.model';
import type { SetupVersion } from '../../models/setup/setup.model';
import { toRun } from '../../models/run/run.mapper';

const v = (n: number): SetupVersion => ({ version: n, status: n === 5 ? 'APPROVED' : 'DRAFT', changeSummary: null, createdAt: null, bestRun: null, liveParams: null, approvedRunId: null });
const run = (over: Record<string, unknown>): Run => toRun({ runId: 'r', mode: 'WALK_FORWARD', status: 'DONE', pass: true, version: 6, finishedAt: new Date().toISOString(), ...over });

describe('toVersionTimelineVm', () => {
  it('6 mốc, v5 current, mốc cuối không có đường nối', () => {
    const vm = toVersionTimelineVm([6, 5, 4, 3, 2, 1].map(v), 5);
    expect(vm.length).toBe(6);
    expect(vm.map((n) => n.version)).toEqual([1, 2, 3, 4, 5, 6]);
    expect(vm.find((n) => n.version === 5)?.current).toBe(true);
    expect(vm.filter((n) => n.current).length).toBe(1);
    expect(vm[5].last).toBe(true);
    expect(vm[0].last).toBe(false);
  });
  it('chưa duyệt → không mốc nào current', () => {
    expect(toVersionTimelineVm([v(1)], null)[0].current).toBe(false);
  });
});

describe('eligibleApproveRuns', () => {
  const now = Date.now();
  it('chỉ WALK_FORWARD, DONE, ĐẠT, đúng phiên bản, ≤ 30 ngày', () => {
    const runs = [
      run({ runId: 'ok' }),
      run({ runId: 'quick', mode: 'QUICK' }),
      run({ runId: 'fail', pass: false }),
      run({ runId: 'running', status: 'RUNNING' }),
      run({ runId: 'oldver', version: 5 }),
      run({ runId: 'old', finishedAt: new Date(now - 31 * 86_400_000).toISOString() }),
      run({ runId: 'nodate', finishedAt: null }),
    ];
    expect(eligibleApproveRuns(runs, 6, now).map((r) => r.runId)).toEqual(['ok']);
  });
  it('đúng 30 ngày vẫn hợp lệ', () => {
    expect(eligibleApproveRuns([run({ finishedAt: new Date(now - 30 * 86_400_000).toISOString() })], 6, now).length).toBe(1);
  });
});
