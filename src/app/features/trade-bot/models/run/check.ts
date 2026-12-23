import { formatNumber } from '@shared/utils/number-format';
import type { RunCheck } from './run.model';

export interface CheckVm {
  readonly key: string;
  readonly labelKey: string;
  readonly pass: boolean;
  /** Ví dụ "24.3% > 20%" (trượt) hoặc "312 ≥ 100" (đạt). */
  readonly valueText: string;
}

const PCT = new Set(['cagrPct', 'maxDrawdownPct', 'profitableInstrumentsPct', 'worstYearPct']);

export function checkPasses(c: Pick<RunCheck, 'value' | 'threshold' | 'op'>): boolean {
  if (c.value === null || c.threshold === null) return false;
  return c.op === 'LTE' ? c.value <= c.threshold : c.value >= c.threshold;
}

export function toCheckVm(c: RunCheck): CheckVm {
  const pass = c.pass ?? checkPasses(c);
  const unit = PCT.has(c.key) ? '%' : '';
  const fmt = (v: number | null): string => (v === null ? '—' : `${formatNumber(v, Number.isInteger(v) ? 0 : v < 1 ? 2 : 1)}${unit}`);
  const symbol = c.op === 'LTE' ? (pass ? '≤' : '>') : pass ? '≥' : '<';
  return { key: c.key, labelKey: `tradeBot.check.${c.key}`, pass, valueText: `${fmt(c.value)} ${symbol} ${fmt(c.threshold)}` };
}
