import { dto, dtoList, isDto, numOr0 } from '../dto';
import type { Branch, PreviewPoint, PreviewRequest, PreviewResult } from './rule.model';

export type PreviewTarget = 'rule' | 'setup';

/** Nguồn thực tế của BE là Binance UM; FE chỉ giữ ký hiệu coin nên bổ sung tiền tố khi thiếu. */
export function toInstrumentId(symbol: string): string {
  return symbol.includes(':') ? symbol : `BINANCE_UM:${symbol}`;
}

/** Tách `CODE@N` thành mã và phiên bản; không có `@N` thì phiên bản là `null` (cần tra bản mới nhất). */
export function parsePreviewRef(ref: string): { code: string; version: number | null } {
  const at = ref.lastIndexOf('@');
  const v = at > 0 ? Number(ref.slice(at + 1)) : NaN;
  return Number.isInteger(v) && v >= 1 ? { code: ref.slice(0, at), version: v } : { code: ref, version: null };
}

/** `RulePreviewRequest` của BE: mốc thời gian ISO, `ref` là đối tượng, spec bọc theo loại. */
export function toPreviewBody(req: PreviewRequest, target: PreviewTarget, version: number | null): Record<string, unknown> {
  const base = { instrumentId: toInstrumentId(req.instrumentId), from: new Date(req.from).toISOString(), to: new Date(req.to).toISOString() };
  const kind = target === 'setup' ? 'SETUP' : 'RULE';
  if (req.spec !== undefined && req.spec !== null) {
    const spec = target === 'setup' ? { kind, setup: req.spec } : { kind, rule: withAlias(req.spec) };
    return { ...base, spec };
  }
  const { code } = parsePreviewRef(req.ref ?? '');
  return { ...base, ref: { kind, code, version } };
}

/** BE cần nút `{alias, rule}`; spec dán trần (đã là `{kind: ...}`) thì bọc thêm alias. */
function withAlias(spec: unknown): unknown {
  return isDto(spec) && 'alias' in spec && 'rule' in spec ? spec : { alias: 'preview', rule: spec };
}

const ms = (v: unknown): number => (typeof v === 'string' ? Date.parse(v) : 0);

/** `RulePreviewResponse` của BE → `PreviewResult` mà màn hình đang dùng. */
export function toPreviewResult(raw: unknown): PreviewResult {
  const d = dto(raw);
  // Dữ liệu mock vẫn ở dạng cũ (`branches`), giữ nguyên để màn hình chạy được khi bật mock.
  if (Array.isArray(d['branches'])) return d as unknown as PreviewResult;
  const nodes = dtoList(d['nodes']);
  const strongest = dto(d['strongestFilter']);
  const points: Record<string, readonly number[]> = {};
  const branches = nodes.map((n): Branch => {
    const alias = String(n['alias']);
    points[alias] = Array.isArray(n['barTimes']) ? n['barTimes'].map(ms) : [];
    return {
      alias,
      kind: String(n['kind']).toLowerCase() === 'condition' ? 'condition' : 'event',
      tf: String(n['timeframe'] ?? ''),
      evaluator: alias,
      description: '',
      depth: 0,
      matches: numOr0(n['count']),
      truePct: typeof n['truePct'] === 'number' ? n['truePct'] : null,
    };
  });
  const pivots = dtoList(dto(d['overlays'])['pivots']).map((p): PreviewPoint => ({ time: ms(p['time']), price: numOr0(p['price']) }));
  return {
    matches: Array.isArray(d['matches']) ? d['matches'].length : 0,
    branches,
    scannedBars: numOr0(d['barsScanned']),
    durationMs: numOr0(d['elapsedMs']),
    strongestFilter: typeof strongest['alias'] === 'string' ? strongest['alias'] : null,
    points,
    pivots,
  };
}
