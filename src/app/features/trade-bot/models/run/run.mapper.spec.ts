import { describe, expect, it } from 'vitest';
import { toRun } from './run.mapper';

/** Mẫu rút gọn từ `RunResponse` thật của BE (lồng setup, period, progress, result). */
const beRun = {
  id: 'run_1',
  setup: { code: 'E2E_SELL', version: 2 },
  mode: 'WALK_FORWARD',
  universe: ['BINANCE_UM:BTCUSDT', 'BINANCE_UM:ETHUSDT'],
  period: { from: '2025-01-01', to: '2026-12-01' },
  status: 'DONE',
  progress: { phase: 'DONE', pct: 100 },
  finishedAt: '2026-12-12T02:33:14Z',
  result: {
    verdict: { pass: false },
    metrics: { trades: 695, cagrPct: -37.2, maxDrawdownPct: 70.1, expectancyR: -0.06 },
    paramStability: { score: 0.8 },
    checks: [{ code: 'profitableInstrumentsPct', op: 'GTE', threshold: 70, actual: 50, pass: false }],
    equityCurve: [{ time: '2025-01-01T00:00:00Z', equity: 100 }, { time: '2025-01-02T00:00:00Z', equity: 80 }],
    yearly: [{ year: 2025, returnPct: 2.7, trades: 149 }],
    exitReasons: { SL: 3, TP: 1 },
    instruments: [{ instrumentId: 'BINANCE_UM:BTCUSDT', trades: 10, winRate: 40, totalR: 1, avgR: 0.1 }],
  },
};

describe('toRun (BE RunResponse)', () => {
  it('đọc id, setup, kỳ và tiến độ từ các nhánh lồng nhau', () => {
    const r = toRun(beRun);
    expect(r).toMatchObject({ runId: 'run_1', setupCode: 'E2E_SELL', version: 2, from: '2025-01-01', to: '2026-12-01', progressPct: 100, instrumentCount: 2, pass: false });
  });

  it('dựng summary, checks, đường vốn, lý do thoát và thống kê coin', () => {
    const r = toRun(beRun);
    expect(r.summary).toMatchObject({ totalTrades: 695, cagrPct: -37.2, profitableInstrumentsPct: 50, paramStability: 0.8 });
    expect(r.checks[0]).toEqual({ key: 'profitableInstrumentsPct', value: 50, threshold: 70, op: 'GTE', pass: false });
    expect(r.metrics?.curve[1].drawdownPct).toBeCloseTo(20);
    expect(r.metrics?.exitReasons).toEqual([{ reason: 'SL', count: 3, sharePct: 75 }, { reason: 'TP', count: 1, sharePct: 25 }]);
    expect(r.instrumentStats[0].winRatePct).toBe(40);
  });

  it('run chưa có result thì summary và metrics là null', () => {
    const r = toRun({ id: 'run_2', setup: { code: 'S', version: 1 }, mode: 'QUICK', status: 'QUEUED' });
    expect(r.summary).toBeNull();
    expect(r.metrics).toBeNull();
  });
});
