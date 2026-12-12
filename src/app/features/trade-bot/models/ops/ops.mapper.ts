import { dto, dtoList, numOr0 } from '../dto';
import type { RunStatus } from '../status';
import type { OpsBackfillItem, OpsFailedRun, OpsIssue, OpsOverview, OpsQueueItem, OpsSync, OpsWebsocket, OpsWsState } from './ops.model';

/** Độ trễ (ms) trên mức này thì coi websocket là chậm. */
export const WS_SLOW_LAG_MS = 5_000;

const str = (v: unknown): string => (typeof v === 'string' ? v : '');
const ms = (v: unknown): number | null => {
  const t = typeof v === 'string' ? Date.parse(v) : NaN;
  return Number.isNaN(t) ? null : t;
};

function toWebsocket(raw: unknown): OpsWebsocket {
  const r = dto(raw);
  const stale = numOr0(r['staleInstruments']);
  const lag = numOr0(r['lagMs']);
  const connections = numOr0(r['connections']);
  const state: OpsWsState = connections === 0 ? 'DOWN' : lag > WS_SLOW_LAG_MS || stale > 0 ? 'SLOW' : 'OK';
  // BE chỉ trả số lượng instrument chậm, không có danh sách → để rỗng.
  return { state, connections, streams: numOr0(r['streams']), reconnects24h: numOr0(r['reconnects24h']), latencyP95Ms: lag, staleSymbols: [] };
}

function toSync(raw: unknown): OpsSync {
  const r = dto(raw);
  const failing = Array.isArray(r['failing']) ? r['failing'].filter((x): x is string => typeof x === 'string') : [];
  return {
    lastSyncAt: ms(r['lastRunAt']),
    failing: failing.map((symbol) => ({ symbol, error: '' })),
    weightUsed: numOr0(r['weightUsed']),
    weightLimit: numOr0(r['weightLimit']),
    rateLimit429: numOr0(r['http429Last24h']),
    rateLimit418: numOr0(r['http418Last24h']),
  };
}

const toBackfill = (raw: unknown): OpsBackfillItem[] =>
  dtoList(raw).map((b) => ({ symbol: str(b['instrumentId']), monthsDone: numOr0(b['monthsDone']), monthsTotal: numOr0(b['monthsTotal']) }));

const toQueue = (raw: unknown): OpsQueueItem[] =>
  dtoList(raw).map((q, i) => ({
    runId: str(q['runId']),
    position: i + 1,
    setupCode: str(q['setupCode']),
    status: (str(q['status']) || 'QUEUED') as RunStatus,
    createdBy: '',
    byAi: false,
    etaSec: null,
  }));

const toFailed = (raw: unknown): OpsFailedRun[] =>
  dtoList(raw).map((f) => ({ runId: str(f['runId']), setupCode: str(f['setupCode']), errorMessage: str(f['errorCode']), at: ms(f['finishedAt']) ?? 0 }));

function deriveIssues(ws: OpsWebsocket, sync: OpsSync): OpsIssue[] {
  const issues: OpsIssue[] = [];
  if (ws.state === 'DOWN') issues.push({ severity: 'error', area: 'websocket', message: 'Websocket không có kết nối nào' });
  if (ws.state === 'SLOW') issues.push({ severity: 'warning', area: 'websocket', message: `Nến live chậm (${ws.latencyP95Ms} ms)` });
  for (const f of sync.failing) issues.push({ severity: 'error', area: 'sync', message: `${f.symbol}: đồng bộ lỗi` });
  if (sync.rateLimit418 > 0) issues.push({ severity: 'error', area: 'sync', message: `Bị Binance chặn IP (418) ${sync.rateLimit418} lần` });
  return issues;
}

/** Tổng quan vận hành của BE → `OpsOverview` của web. Chuỗi thời gian (latency, weight) BE chưa có nên để rỗng. */
export function toOpsOverview(raw: unknown, now: number): OpsOverview {
  const r = dto(raw);
  const websocket = toWebsocket(r['websocket']);
  const sync = toSync(r['sync']);
  const queue = dto(r['queue']);
  return {
    updatedAt: now,
    issues: deriveIssues(websocket, sync),
    websocket,
    sync,
    backfill: toBackfill(r['backfill']),
    queue: toQueue(queue['active']),
    recentFailed: toFailed(queue['failedRecent']),
    wsLatencySeries: [],
    weightSeries: [],
    rateLimitEvents: [],
    sectionErrors: {},
  };
}
