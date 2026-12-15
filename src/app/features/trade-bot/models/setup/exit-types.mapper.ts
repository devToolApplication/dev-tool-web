import { dto, dtoList } from '../dto';
import type { ExitTypeDef, ExitTypes, ParamBounds } from './exit-types.model';

const numOrNull = (v: unknown): number | null => (typeof v === 'number' && Number.isFinite(v) ? v : null);

function toBounds(raw: unknown): ParamBounds {
  const d = dto(raw);
  const values = Array.isArray(d['values']) ? d['values'].filter((x): x is string => typeof x === 'string') : [];
  return { min: numOrNull(d['min']), max: numOrNull(d['max']), step: numOrNull(d['step']), values };
}

function toBoundsMap(raw: unknown): Record<string, ParamBounds> {
  return Object.fromEntries(Object.entries(dto(raw)).map(([name, b]) => [name, toBounds(b)]));
}

function toDef(raw: unknown): ExitTypeDef {
  const d = dto(raw);
  return { type: typeof d['type'] === 'string' ? d['type'] : '', params: toBoundsMap(d['params']) };
}

/** `ExitTypeResponse` của BE → `ExitTypes`. Dữ liệu rỗng cho kết quả rỗng, không ném lỗi. */
export function toExitTypes(raw: unknown): ExitTypes {
  const r = dto(raw);
  return {
    stopLoss: dtoList(r['stopLoss']).map(toDef),
    takeProfit: dtoList(r['takeProfit']).map(toDef),
    timeExit: toDef(r['timeExit']),
    guards: toBoundsMap(r['guards']),
    entry: typeof r['entry'] === 'string' ? r['entry'] : '',
  };
}
