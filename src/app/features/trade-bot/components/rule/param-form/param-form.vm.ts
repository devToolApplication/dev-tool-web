import type { CatalogEntry, CatalogParam, CatalogParamKind } from '../../../models/rule/rule.model';

const K = 'tradeBot.setupCreate.param.';

export interface ParamError {
  readonly key: string;
  readonly values: Readonly<Record<string, number>>;
}

export interface ParamOption {
  readonly label: string;
  readonly value: string;
}

export interface ParamFieldVm {
  readonly name: string;
  readonly kind: CatalogParamKind;
  readonly min: number | null;
  readonly max: number | null;
  readonly step: number | null;
  readonly options: ParamOption[];
  readonly required: boolean;
  readonly value: unknown;
  readonly error: ParamError | null;
}

const isEmpty = (v: unknown): boolean => v === null || v === undefined || v === '' || (Array.isArray(v) && v.length === 0);

/** Ghi một tham số: ô rỗng bị bỏ khỏi `params` (không gửi `null`), `0` và `NaN` được giữ (NaN để báo lỗi). */
export function setParam(params: Readonly<Record<string, unknown>>, name: string, value: unknown): Record<string, unknown> {
  const { [name]: _drop, ...rest } = params;
  return isEmpty(value) ? rest : { ...rest, [name]: value };
}

/** Tên các tham số bắt buộc thêm theo `conditionals` (vd PRICE_MA: mode CROSS_* ⇒ crossMode). */
export function applyConditionals(entry: CatalogEntry, params: Readonly<Record<string, unknown>>): string[] {
  const names = entry.conditionals.filter((c) => c.whenIn.includes(String(params[c.whenParam]))).flatMap((c) => c.require);
  return [...new Set(names)];
}

function numberError(p: CatalogParam, v: number): ParamError | null {
  if (Number.isNaN(v)) return { key: `${K}nan`, values: {} };
  if (p.min !== null && v < p.min) return { key: `${K}belowMin`, values: { min: p.min } };
  if (p.max !== null && v > p.max) return { key: `${K}aboveMax`, values: { max: p.max } };
  if (p.step && !onStep(v, p.min ?? 0, p.step)) return { key: `${K}step`, values: { step: p.step } };
  return null;
}

/** `(v - base) / step` là số nguyên, chịu sai số dấu phẩy động của số thập phân. */
function onStep(v: number, base: number, step: number): boolean {
  const q = (v - base) / step;
  return Math.abs(q - Math.round(q)) < 1e-9;
}

function listError(p: CatalogParam, value: unknown): ParamError | null {
  if (!Array.isArray(value)) return { key: `${K}notAllowed`, values: {} };
  if (p.kind === 'enumList') return value.every((x) => p.values.includes(String(x))) ? null : { key: `${K}notAllowed`, values: {} };
  for (const x of value) {
    const e = typeof x === 'number' ? numberError(p, x) : { key: `${K}nan`, values: {} };
    if (e) return e;
  }
  return null;
}

function validate(p: CatalogParam, value: unknown, required: boolean): ParamError | null {
  if (isEmpty(value)) return required ? { key: `${K}required`, values: {} } : null;
  if (p.kind === 'number' || p.kind === 'integer') return typeof value === 'number' ? numberError(p, value) : { key: `${K}nan`, values: {} };
  if (p.kind === 'enum') return p.values.includes(String(value)) ? null : { key: `${K}notAllowed`, values: {} };
  return listError(p, value);
}

export function buildField(p: CatalogParam, value: unknown, required: boolean): ParamFieldVm {
  return {
    name: p.name,
    kind: p.kind,
    min: p.min,
    max: p.max,
    step: p.step,
    options: p.values.map((v) => ({ label: v, value: v })),
    required,
    value,
    error: validate(p, value, required),
  };
}

/** Dựng view-model của từng ô tham số theo catalog: nhãn/biên/option/bắt buộc và lỗi cục bộ. */
export function buildParamFields(entry: CatalogEntry, params: Readonly<Record<string, unknown>>): ParamFieldVm[] {
  const conditional = new Set(applyConditionals(entry, params));
  return entry.params.map((p) => buildField(p, params[p.name], p.required || conditional.has(p.name)));
}

/** "1, 2, x" → [1, 2, NaN]: giữ NaN để ô báo lỗi thay vì lặng lẽ bỏ phần tử. */
export function parseIntegerList(text: string): number[] {
  return text.split(',').map((t) => t.trim()).filter((t) => t !== '').map(Number);
}

export const formatIntegerList = (v: unknown): string => (Array.isArray(v) ? v.join(', ') : '');
