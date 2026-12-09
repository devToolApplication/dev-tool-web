import type { Run } from '../../models/run/run.model';
import type { SetupVersion } from '../../models/setup/setup.model';
import type { SetupStatus } from '../../models/status';

export interface TimelineNodeVm {
  readonly version: number;
  readonly status: SetupStatus;
  readonly changeSummary: string | null;
  readonly createdAt: string | null;
  readonly cagrPct: number | null;
  /** Phiên bản đang duyệt: `aria-current="true"`. */
  readonly current: boolean;
  /** Mốc cuối không có đường nối. */
  readonly last: boolean;
}

export function toVersionTimelineVm(versions: readonly SetupVersion[], approved: number | null): TimelineNodeVm[] {
  const sorted = [...versions].sort((a, b) => a.version - b.version);
  return sorted.map((v, i) => ({
    version: v.version,
    status: v.status,
    changeSummary: v.changeSummary,
    createdAt: v.createdAt,
    cagrPct: v.bestRun?.cagrPct ?? null,
    current: v.version === approved,
    last: i === sorted.length - 1,
  }));
}

export const APPROVE_MAX_AGE_DAYS = 30;

/** Chỉ run WALK_FORWARD, DONE, ĐẠT, đúng phiên bản, không cũ quá 30 ngày mới duyệt được. */
export function eligibleApproveRuns(runs: readonly Run[], version: number, now = Date.now()): Run[] {
  const maxAge = APPROVE_MAX_AGE_DAYS * 86_400_000;
  return runs.filter((r) => {
    if (r.mode !== 'WALK_FORWARD' || r.status !== 'DONE' || r.pass !== true || r.version !== version) return false;
    const done = r.finishedAt ? Date.parse(r.finishedAt) : NaN;
    return Number.isFinite(done) && now - done <= maxAge;
  });
}

export interface Violation {
  readonly rule: string;
  readonly message: string;
}
