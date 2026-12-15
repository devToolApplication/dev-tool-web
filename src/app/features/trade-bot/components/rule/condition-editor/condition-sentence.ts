import type { CatalogEntry } from '../../../models/rule/rule.model';
import type { ConditionNode } from '../../../models/setup/setup-draft.model';

export interface Sentence {
  readonly key: string;
  readonly values: Readonly<Record<string, string | number>>;
}

const K = 'tradeBot.setupCreate.sentence.';

const fmt = (v: unknown): string => (Array.isArray(v) ? v.join(',') : String(v));

const paramsText = (p: Readonly<Record<string, unknown>> | undefined): string =>
  Object.entries(p ?? {}).sort(([a], [b]) => a.localeCompare(b)).map(([k, v]) => `${k}=${fmt(v)}`).join(', ');

/** Câu mô tả một nút: trả key i18n và tham số, không trả chữ đã dịch. */
export function conditionSentence(n: ConditionNode, catalog: readonly CatalogEntry[]): Sentence {
  if (n.kind === 'GROUP') return { key: n.operator === 'OR' ? `${K}groupOr` : `${K}groupAnd`, values: { n: n.children?.length ?? 0 } };
  if (n.kind === 'NOT') return { key: `${K}not`, values: {} };
  if (n.kind === 'SEQUENCE') return { key: `${K}sequence`, values: { n: n.steps?.length ?? 0 } };
  if (n.kind === 'REF') return { key: `${K}ref`, values: { ref: n.ref ?? '', version: n.version ?? 1 } };
  const evaluator = n.evaluator ?? '';
  if (!catalog.some((c) => c.evaluator === evaluator)) return { key: 'tradeBot.setupCreate.unknownEvaluator', values: { evaluator } };
  const base = { evaluator, params: paramsText(n.params) };
  return n.timeframe ? { key: `${K}atomicTf`, values: { ...base, timeframe: n.timeframe } } : { key: `${K}atomic`, values: base };
}

/** Thay `{tên}` bằng giá trị (i18n của dự án không có nội suy). */
export const interpolate = (text: string, values: Readonly<Record<string, string | number>>): string =>
  text.replace(/\{(\w+)\}/g, (m, k: string) => (k in values ? String(values[k]) : m));
