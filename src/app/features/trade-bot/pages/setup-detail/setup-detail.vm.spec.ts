import { describe, expect, it } from 'vitest';
import { buildLiveVsTableConfig, buildRunsTableConfig, eligibleApproveRuns, parseSetupTab, toApprovedRunMetrics, toLiveVsRows, toVersionTimelineVm } from './setup-detail.vm';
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

describe('parseSetupTab', () => {
  it('tab hợp lệ giữ nguyên, còn lại về overview', () => {
    expect(parseSetupTab('config')).toBe('config');
    expect(parseSetupTab('x')).toBe('overview');
    expect(parseSetupTab(null)).toBe('overview');
  });
});

describe('toApprovedRunMetrics', () => {
  it('định dạng phần trăm, giữ null khi thiếu số liệu', () => {
    const full = toApprovedRunMetrics(run({ summary: { cagrPct: 20, maxDrawdownPct: 10, profitableInstrumentsPct: 70, totalTrades: 300 } }));
    expect(full.totalTrades).toBe(300);
    expect(full.cagr).toContain('20');
    const none = toApprovedRunMetrics(run({ summary: null }));
    expect(none).toEqual({ cagr: null, maxDrawdown: null, profitableInstruments: null, totalTrades: null });
  });
});

describe('toLiveVsRows / bảng live vs backtest', () => {
  it('diff = live − ngoài mẫu; thiếu một bên thì null', () => {
    const rows = toLiveVsRows({ signals: 40, rows: [{ metric: 'winRate', live: 0.6, outOfSample: 0.5 }, { metric: 'expectancyR', live: null, outOfSample: 0.2 }] });
    expect(rows[0].diff).toBeCloseTo(0.1);
    expect(rows[1].diff).toBeNull();
  });

  it('config có 4 cột, rowKey theo metric, ô thiếu số liệu trả null', () => {
    const cfg = buildLiveVsTableConfig((k) => k);
    expect(cfg.columns.map((c) => c.key)).toEqual(['metric', 'live', 'oos', 'diff']);
    const row = { metric: 'winRate', live: null, outOfSample: 0.2, diff: null };
    expect(cfg.rowKey(row)).toBe('winRate');
    expect(cfg.columns[1].value?.(row)).toBeNull();
    expect(cfg.columns[0].value?.(row)).toBe('tradeBot.metric.winRate');
  });
});

describe('buildRunsTableConfig', () => {
  it('cho chọn tối đa hai run; cột CAGR để null khi chưa có số liệu', () => {
    const cfg = buildRunsTableConfig((k) => k);
    expect(cfg.selection?.max).toBe(2);
    const r = run({ summary: null });
    expect(cfg.columns.find((c) => c.key === 'cagr')?.value?.(r)).toBeNull();
    expect(cfg.columns.find((c) => c.key === 'mode')?.value?.(r)).toBe('tradeBot.runMode.WALK_FORWARD');
  });
});
