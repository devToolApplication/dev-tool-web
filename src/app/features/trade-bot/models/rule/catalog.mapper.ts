import { dto, dtoList } from '../dto';
import type { CatalogEntry, CatalogParam, CatalogParamKind, ConditionalRequirement } from './rule.model';

const numOrNull = (v: unknown): number | null => (typeof v === 'number' && Number.isFinite(v) ? v : null);
const strList = (v: unknown): string[] => (Array.isArray(v) ? v.filter((x): x is string => typeof x === 'string') : []);

function kindOf(def: Record<string, unknown>): CatalogParamKind {
  if (def['type'] === 'array') return dto(def['items'])['type'] === 'integer' ? 'integerList' : 'enumList';
  if (Array.isArray(def['enum'])) return 'enum';
  return def['type'] === 'integer' ? 'integer' : 'number';
}

function toParam(name: string, raw: unknown, required: ReadonlySet<string>): CatalogParam {
  const d = dto(raw);
  const kind = kindOf(d);
  // Mảng số mang min/max trong `items`; còn lại nằm ngay trên tham số.
  const bounds = kind === 'integerList' ? dto(d['items']) : d;
  const values = kind === 'enumList' ? strList(dto(d['items'])['enum']) : strList(d['enum']);
  return {
    name,
    kind,
    min: numOrNull(bounds['minimum']),
    max: numOrNull(bounds['maximum']),
    default: numOrNull(d['default']),
    step: numOrNull(d['multipleOf']),
    values,
    required: required.has(name),
    defaultValue: d['default'],
  };
}

/** `allOf[{ if:{properties:{p:{enum}}}, then:{required} }]` của JSON Schema → điều kiện bắt buộc theo giá trị. */
function toConditionals(allOf: unknown): ConditionalRequirement[] {
  return dtoList(allOf).flatMap((clause) => {
    const [whenParam, cond] = Object.entries(dto(dto(clause['if'])['properties']))[0] ?? [];
    const require = strList(dto(clause['then'])['required']);
    return whenParam && require.length ? [{ whenParam, whenIn: strList(dto(cond)['enum']), require }] : [];
  });
}

/** Tham số JSON-schema của BE → `CatalogParam` đủ kiểu (số, enum, danh sách). */
function toParams(schema: Record<string, unknown>): CatalogParam[] {
  const required = new Set(strList(schema['required']));
  return Object.entries(dto(schema['properties'])).map(([name, def]) => toParam(name, def, required));
}

/** `{name, concepts[], params:{properties}, facts[]}` của BE → `CatalogEntry` của web (BE không có mô tả). */
export function toCatalogEntry(raw: unknown): CatalogEntry {
  const r = dto(raw);
  const schema = dto(r['params']);
  return {
    evaluator: typeof r['name'] === 'string' ? r['name'] : '',
    concept: strList(r['concepts'])[0] ?? '',
    description: '',
    params: toParams(schema),
    conditionals: toConditionals(schema['allOf']),
    facts: strList(r['facts']),
  };
}

export const toCatalogEntries = (raw: unknown): CatalogEntry[] => dtoList(raw).map(toCatalogEntry);
