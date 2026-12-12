import { dto, dtoList } from '../dto';
import type { CatalogEntry, CatalogParam } from './rule.model';

const numOrNull = (v: unknown): number | null => (typeof v === 'number' && Number.isFinite(v) ? v : null);
const strList = (v: unknown): string[] => (Array.isArray(v) ? v.filter((x): x is string => typeof x === 'string') : []);
const scalar = (v: unknown): number | string | null => (typeof v === 'string' ? v : numOrNull(v));

function toDefault(v: unknown): CatalogParam['default'] {
  if (Array.isArray(v)) return v.filter((x): x is number | string => typeof x === 'string' || numOrNull(x) !== null);
  return scalar(v);
}

/** JSON-schema một tham số của BE → `CatalogParam`: số, chọn một (`enum`) hoặc chọn nhiều (`array`). */
function toParam(name: string, def: unknown): CatalogParam {
  const d = dto(def);
  if (d['type'] === 'array') {
    const items = dto(d['items']);
    return { name, kind: 'list', min: numOrNull(items['minimum']), max: numOrNull(items['maximum']), step: null, values: strList(items['enum']), default: toDefault(d['default']) };
  }
  const values = strList(d['enum']);
  const kind = values.length ? 'choice' : 'number';
  return { name, kind, min: numOrNull(d['minimum']), max: numOrNull(d['maximum']), step: numOrNull(d['multipleOf']), values, default: toDefault(d['default']) };
}

function toParams(raw: unknown): CatalogParam[] {
  return Object.entries(dto(dto(raw)['properties'])).map(([name, def]) => toParam(name, def));
}

/** `{name, concepts[], params:{properties}, facts[]}` của BE → `CatalogEntry` của web (BE không có mô tả). */
export function toCatalogEntry(raw: unknown): CatalogEntry {
  const r = dto(raw);
  return {
    evaluator: typeof r['name'] === 'string' ? r['name'] : '',
    concept: strList(r['concepts'])[0] ?? '',
    description: '',
    params: toParams(r['params']),
    facts: strList(r['facts']),
  };
}

export const toCatalogEntries = (raw: unknown): CatalogEntry[] => dtoList(raw).map(toCatalogEntry);
