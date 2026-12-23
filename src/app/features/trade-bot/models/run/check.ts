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
  const digits = (v: number): number => (Number.isInteger(v) ? 0 : v < 1 ? 2 : 1);
  // Làm tròn mà hai vế thành bằng nhau ("3.0 < 3") thì thêm chữ số cho tới khi thấy được chỗ khác.
  let extra = 0;
  while (c.value !== null && c.threshold !== null && c.value !== c.threshold && Number(c.value.toFixed(digits(c.value) + extra)) === c.threshold && extra < 4) extra++;
  const fmt = (v: number | null): string => (v === null ? '—' : `${formatNumber(v, Number.isInteger(v) ? 0 : digits(v) + extra)}${unit}`);
  const symbol = c.op === 'LTE' ? (pass ? '≤' : '>') : pass ? '≥' : '<';
  return { key: c.key, labelKey: `tradeBot.check.${c.key}`, pass, valueText: `${fmt(c.value)} ${symbol} ${fmt(c.threshold)}` };
}
