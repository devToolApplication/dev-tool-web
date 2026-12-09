import { describe, expect, it } from 'vitest';
import { toRun } from '../../models/run/run.mapper';
import { approveBlockedReason, parseRunTab, toDrawdownSeries, toEquitySeries, toRunMetricStrip } from './run-report.vm';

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
