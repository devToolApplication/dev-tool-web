import { dto, dtoList } from '../dto';
import type { CatalogEntry, CatalogParam } from './rule.model';

const numOrNull = (v: unknown): number | null => (typeof v === 'number' && Number.isFinite(v) ? v : null);
const strList = (v: unknown): string[] => (Array.isArray(v) ? v.filter((x): x is string => typeof x === 'string') : []);

/** Tham số JSON-schema của BE → danh sách `CatalogParam`; chỉ giữ tham số kiểu số (min/max/default). */
function toParams(raw: unknown): CatalogParam[] {
  const props = dto(dto(raw)['properties']);
  return Object.entries(props).map(([name, def]) => {
    const d = dto(def);
    return { name, min: numOrNull(d['minimum']), max: numOrNull(d['maximum']), default: numOrNull(d['default']) };
  });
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
