import { describe, expect, it } from 'vitest';
import type { Run } from '../../models/run/run.model';
import { toCompareMetrics, toEquityOverlay, toParamDiffRows } from './run-compare.vm';

const run = (id: string, cagr: number, dd: number, curve: { t: string; equity: number; drawdownPct: number }[] = []): Run =>
  ({
    runId: id, setupCode: 'S', version: 1, mode: 'WALK_FORWARD', status: 'DONE', pass: true, progressPct: null, from: null, to: null, instrumentCount: 1, paramSetCount: 1, finishedAt: null, checks: [],
    summary: { cagrPct: cagr, maxDrawdownPct: dd, profitableInstrumentsPct: 70, totalTrades: 300, expectancyR: 0.2, paramStability: 0.6 },
    metrics: { curve, byYear: [], byWindow: [], stability: [], exitReasons: [] }, instrumentStats: [], errorMessage: null,
  }) as Run;

describe('toParamDiffRows', () => {
  it('đánh dấu changed đúng: khác giá trị, thiếu một bên; giống nhau thì không', () => {
    const rows = toParamDiffRows({ lookback: 20, tol: 0.15, nest: { a: 1 }, only: true }, { lookback: 30, tol: 0.15, nest: { a: 1 }, extra: 'x' });
    const by = Object.fromEntries(rows.map((r) => [r.path, r]));
    expect(by['lookback']).toMatchObject({ a: '20', b: '30', changed: true });
    expect(by['tol'].changed).toBe(false);
    expect(by['nest.a'].changed).toBe(false);
    expect(by['only']).toMatchObject({ a: 'true', b: null, changed: true });
    expect(by['extra']).toMatchObject({ a: null, b: '"x"', changed: true });
  });

  it('thiếu cả spec hai bên → không có dòng; một bên null thì mọi dòng đều khác', () => {
    expect(toParamDiffRows(null, null)).toEqual([]);
    expect(toParamDiffRows({ a: 1 }, null).every((r) => r.changed)).toBe(true);
  });
});

describe('toCompareMetrics', () => {
  it('delta = B − A; thụt vốn tốt khi thấp hơn; thiếu một bên → null', () => {
    const rows = toCompareMetrics(run('a', 18, 24), run('b', 15, 18));
    const by = Object.fromEntries(rows.map((r) => [r.key, r]));
    expect(by['cagrPct']).toMatchObject({ delta: -3, betterWhen: 'higher' });
    expect(by['maxDrawdownPct']).toMatchObject({ delta: -6, betterWhen: 'lower' });
    expect(toCompareMetrics(run('a', 1, 1), null).every((r) => r.delta === null)).toBe(true);
  });
});

describe('toEquityOverlay', () => {
  it('A nét liền, B nét đứt; bỏ đường không có điểm', () => {
    const c = [{ t: '2026-01-01T00:00:00Z', equity: 1, drawdownPct: 0 }, { t: '2026-01-02T00:00:00Z', equity: 2, drawdownPct: 1 }];
    const s = toEquityOverlay(run('a', 1, 1, c), run('b', 1, 1, c), 'A', 'B');
    expect(s.map((x) => [x.id, !!x.dashed])).toEqual([['a', false], ['b', true]]);
    expect(toEquityOverlay(run('a', 1, 1, c), run('b', 1, 1, []), 'A', 'B')).toHaveLength(1);
  });
});
