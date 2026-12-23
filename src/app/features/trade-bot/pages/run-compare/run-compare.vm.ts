import type { LineSeriesInput } from '@shared/ui/patterns/line-chart/line-chart.models';
import type { Run } from '../../models/run/run.model';
import { toEquitySeries } from '../run-report/run-report.vm';

export interface ParamDiffRow {
  readonly path: string;
  readonly a: string | null;
  readonly b: string | null;
  readonly changed: boolean;
}

function flatten(v: unknown, path: string, out: Map<string, string>): void {
  if (Array.isArray(v)) {
    if (v.length === 0) out.set(path, '[]');
    v.forEach((x, i) => flatten(x, `${path}[${i}]`, out));
  } else if (v && typeof v === 'object') {
    const e = Object.entries(v);
    if (e.length === 0) out.set(path, '{}');
    for (const [k, x] of e) flatten(x, path ? `${path}.${k}` : k, out);
  } else {
    out.set(path, JSON.stringify(v));
  }
}

/** So từng tham số lá của hai spec; thiếu bên nào thì bên đó là null và dòng tính là khác. */
export function toParamDiffRows(a: unknown, b: unknown): ParamDiffRow[] {
  const ma = new Map<string, string>();
  const mb = new Map<string, string>();
  if (a != null) flatten(a, '', ma);
  if (b != null) flatten(b, '', mb);
  const paths = [...new Set([...ma.keys(), ...mb.keys()])];
  return paths.map((path) => {
    const va = ma.get(path) ?? null;
    const vb = mb.get(path) ?? null;
    return { path, a: va, b: vb, changed: va !== vb };
  });
}

export interface CompareMetricRow {
  readonly key: string;
  readonly labelKey: string;
  readonly format: 'percent' | 'number' | 'int' | 'r';
  readonly a: number | null;
  readonly b: number | null;
  /** B trừ A; null nếu thiếu một bên. */
  readonly delta: number | null;
  readonly betterWhen: 'higher' | 'lower';
}

const METRICS: readonly { key: keyof NonNullable<Run['summary']>; format: CompareMetricRow['format']; betterWhen: 'higher' | 'lower' }[] = [
  { key: 'cagrPct', format: 'percent', betterWhen: 'higher' },
  { key: 'maxDrawdownPct', format: 'percent', betterWhen: 'lower' },
  { key: 'profitableInstrumentsPct', format: 'percent', betterWhen: 'higher' },
  { key: 'totalTrades', format: 'int', betterWhen: 'higher' },
  { key: 'expectancyR', format: 'r', betterWhen: 'higher' },
  { key: 'paramStability', format: 'number', betterWhen: 'higher' },
];

export function toCompareMetrics(a: Run | null, b: Run | null): CompareMetricRow[] {
  return METRICS.map((m) => {
    const va = a?.summary?.[m.key] ?? null;
    const vb = b?.summary?.[m.key] ?? null;
    return { key: m.key, labelKey: `tradeBot.check.${m.key}`, format: m.format, a: va, b: vb, delta: va === null || vb === null ? null : Math.round((vb - va) * 1000) / 1000, betterWhen: m.betterWhen };
  });
}

/** Hai đường vốn: A nét liền, B nét đứt. */
export function toEquityOverlay(a: Run | null, b: Run | null, labelA: string, labelB: string): LineSeriesInput[] {
  const sa = toEquitySeries(a?.metrics?.curve ?? [], labelA)[0];
  const sb = toEquitySeries(b?.metrics?.curve ?? [], labelB)[0];
  const out: LineSeriesInput[] = [
    { ...sa, id: 'a', tone: 'primary' },
    { ...sb, id: 'b', tone: 'ok', dashed: true },
  ];
  return out.filter((s) => s.points.length > 0);
}

/** Bên tốt hơn: ưu tiên bên ĐẠT; cùng kết luận thì CAGR cao hơn mà thụt vốn không lớn hơn. */
export function toCompareWinner(a: Run | null, b: Run | null): 'a' | 'b' | null {
  if (!a || !b) return null;
  if (a.pass !== b.pass && (a.pass === true || b.pass === true)) return a.pass === true ? 'a' : 'b';
  const [ca, cb, da, db] = [a.summary?.cagrPct, b.summary?.cagrPct, a.summary?.maxDrawdownPct, b.summary?.maxDrawdownPct];
  if (ca == null || cb == null || da == null || db == null) return null;
  if (cb > ca && db <= da) return 'b';
  if (ca > cb && da <= db) return 'a';
  return null;
}
