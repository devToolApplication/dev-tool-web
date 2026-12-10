import { describe, expect, it } from 'vitest';
import { toRun } from '../../models/run/run.mapper';
import type { Run } from '../../models/run/run.model';
import { approveBlockedReason, parseRunTab, toDrawdownSeries, toEquitySeries, toHighlightWindow, toRunBreadcrumb, toRunMetricStrip, toRunProgress, toRunTabItems } from './run-report.vm';

const run = (over: Record<string, unknown> = {}) =>
  toRun({ runId: 'r', mode: 'WALK_FORWARD', status: 'DONE', pass: true, summary: { cagrPct: 20, maxDrawdownPct: 10, profitableInstrumentsPct: 70, totalTrades: 300, expectancyR: 0.2, paramStability: 0.8 }, ...over });

describe('toRunMetricStrip', () => {
  it('6 thẻ theo thứ tự', () => {
    expect(toRunMetricStrip(run()).map((m) => m.key)).toEqual(['cagrPct', 'maxDrawdownPct', 'profitableInstrumentsPct', 'totalTrades', 'expectancyR', 'paramStability']);
  });
  it('ổn định < 0.6 → warning kèm gợi ý; ≥ 0.6 → default', () => {
    const low = toRunMetricStrip(run({ summary: { paramStability: 0.55 } })).find((m) => m.key === 'paramStability');
    expect(low?.tone).toBe('warning');
    expect(low?.hintKey).toBeTruthy();
    expect(toRunMetricStrip(run()).find((m) => m.key === 'paramStability')?.tone).toBe('default');
  });
  it('chưa có summary → giá trị null, không warning', () => {
    const m = toRunMetricStrip(run({ summary: null }));
    expect(m.every((x) => x.value === null && x.tone === 'default')).toBe(true);
  });
});

describe('approveBlockedReason', () => {
  it('WALK_FORWARD + DONE + ĐẠT → null', () => expect(approveBlockedReason(run())).toBeNull());
  it('QUICK → lý do mode', () => expect(approveBlockedReason(run({ mode: 'QUICK' }))).toContain('mode'));
  it('chưa xong → lý do status', () => expect(approveBlockedReason(run({ status: 'RUNNING' }))).toContain('status'));
  it('không đạt → lý do fail', () => expect(approveBlockedReason(run({ pass: false }))).toContain('fail'));
});

describe('series', () => {
  const curve = [
    { t: '2026-01-02T00:00:00Z', equity: 101, drawdownPct: 2 },
    { t: '2026-01-01T00:00:00Z', equity: 100, drawdownPct: 0 },
    { t: '2026-01-02T00:00:00Z', equity: 102, drawdownPct: 1 },
    { t: 'không-hợp-lệ', equity: 5, drawdownPct: 0 },
    { t: '2026-01-03T00:00:00Z', equity: 103, drawdownPct: 0 },
  ];
  it('điểm thời gian tăng nghiêm ngặt: bỏ trùng, lùi, sai định dạng', () => {
    const times = toEquitySeries(curve, 'e')[0].points.map((p) => p.time);
    expect(times).toEqual([...times].sort((a, b) => a - b));
    expect(new Set(times).size).toBe(times.length);
    expect(times.length).toBe(2);
  });
  it('thụt vốn luôn âm', () => {
    expect(toDrawdownSeries(curve, 'd')[0].points.every((p) => p.value <= 0)).toBe(true);
  });
  it('mảng rỗng → đường rỗng', () => expect(toEquitySeries([], 'e')[0].points).toEqual([]));
});

describe('parseRunTab', () => {
  it('giá trị lạ về review', () => {
    expect(parseRunTab('loss')).toBe('loss');
    expect(parseRunTab('xyz')).toBe('review');
    expect(parseRunTab(null)).toBe('review');
  });
});

describe('toHighlightWindow / toRunTabItems / toRunProgress / toRunBreadcrumb', () => {
  it('toHighlightWindow thêm tiền tố W cho số, giữ nguyên chuỗi khác, null khi rỗng', () => {
    expect(toHighlightWindow('3')).toBe('W3');
    expect(toHighlightWindow('W3')).toBe('W3');
    expect(toHighlightWindow(null)).toBeNull();
    expect(toHighlightWindow('')).toBeNull();
  });

  it('toRunTabItems khoá mọi tab trừ review khi run đang chạy hoặc FAILED', () => {
    const disabled = (run: Run | null, active: boolean) => toRunTabItems(run, active).filter((t) => t.disabled).map((t) => t.value);
    expect(disabled(null, true)).toEqual(['metrics', 'instruments', 'trades', 'loss']);
    expect(disabled({ status: 'FAILED' } as Run, false)).toEqual(['metrics', 'instruments', 'trades', 'loss']);
    expect(disabled({ status: 'DONE' } as Run, false)).toEqual([]);
  });

  it('toRunProgress chỉ có khi run đang chạy; QUEUED → queued', () => {
    const run = { runId: 'r1', status: 'QUEUED', progressPct: null } as Run;
    expect(toRunProgress(run, false)).toBeNull();
    expect(toRunProgress(null, true)).toBeNull();
    expect(toRunProgress(run, true)).toEqual({ id: 'r1', status: 'queued', percent: 0, title: 'r1' });
    expect(toRunProgress({ ...run, status: 'RUNNING', progressPct: 40 } as Run, true)?.status).toBe('running');
  });

  it('toRunBreadcrumb có mục setup khi đã có run, mục cuối là runId', () => {
    expect(toRunBreadcrumb(null, 'r1').map((i) => i.label)).toEqual(['tradeBot.nav.setups', 'r1']);
    expect(toRunBreadcrumb({ setupCode: 'S1' } as Run, 'r1').map((i) => i.label)).toEqual(['tradeBot.nav.setups', 'S1', 'r1']);
  });
});
