import { RUN_MODE, RUN_STATUS, oneOf } from '../status';
import type { RunMode, RunStatus } from '../status';
import type { CurvePoint, RunSummary, ExitReasonRow, InstrumentStat, LossAnalysis, Run, RunCheck, RunMetrics, StabilityRow, Trade, TradeDetail, WindowRow, YearRow } from './run.model';
import { dto, dtoList, isDto, list } from '../dto';

type Rec = Record<string, unknown>;
const num = (v: unknown): number | null => (typeof v === 'number' && Number.isFinite(v) ? v : null);
const str = (v: unknown): string | null => (typeof v === 'string' ? v : null);

/** `RunResponse` của BE lồng `setup`, `period`, `progress`, `result`; vẫn nhận dạng phẳng cũ để mock và dữ liệu cũ chạy được. */
export function toRun(d: Rec): Run {
  const setup = isDto(d['setup']) ? d['setup'] : {};
  const period = isDto(d['period']) ? d['period'] : {};
  const progress = isDto(d['progress']) ? d['progress'] : {};
  const result = isDto(d['result']) ? d['result'] : null;
  const verdict = result && isDto(result['verdict']) ? result['verdict'] : null;
  // Dòng danh sách (`ListItem`) của BE để số liệu phẳng ngay trên đối tượng.
  const s = (result && isDto(result['metrics']) ? result['metrics'] : (d['summary'] ?? ('cagrPct' in d ? d : null))) as Rec | null | undefined;
  const checks = toChecks((result?.['checks'] ?? d['checks'] ?? d['failedChecks']) as Rec[] | undefined);
  return {
    runId: String(d['id'] ?? d['runId']),
    setupCode: String(setup['code'] ?? d['setupCode'] ?? ''),
    version: num(setup['version']) ?? num(d['version']) ?? 0,
    mode: (oneOf(RUN_MODE, d['mode']) ?? 'QUICK') as RunMode,
    status: (oneOf(RUN_STATUS, d['status']) ?? 'QUEUED') as RunStatus,
    pass: typeof verdict?.['pass'] === 'boolean' ? verdict['pass'] : typeof d['pass'] === 'boolean' ? d['pass'] : null,
    progressPct: num(progress['pct']) ?? num(d['progressPct']),
    from: str(period['from']) ?? str(d['from']),
    to: str(period['to']) ?? str(d['to']),
    instrumentCount: Array.isArray(d['universe']) ? d['universe'].length : num(d['instrumentCount']),
    paramSetCount: num(d['paramSetCount']),
    finishedAt: str(d['finishedAt']),
    checks,
    summary: s ? toSummary(s, checks, result) : null,
    metrics: result ? toBeMetrics(result) : isDto(d['metrics']) ? toRunMetrics(d['metrics']) : null,
    instrumentStats: dtoList(result?.['instruments'] ?? d['instrumentStats']).map(toInstrumentStat),
    errorMessage: str(d['errorMessage']) ?? str(d['errorCode']),
  };
}

/** BE ghi `worstYearPct` là "LTE" nhưng thực tế đạt khi năm tệ nhất không thấp hơn ngưỡng. */
function toChecks(raw: Rec[] | undefined): RunCheck[] {
  return (raw ?? []).map((c): RunCheck => {
    const key = String(c['code'] ?? c['key'] ?? c['name']);
    return {
      key,
      value: num(c['actual']) ?? num(c['value']),
      threshold: num(c['threshold']),
      op: key === 'worstYearPct' || (key !== 'maxDrawdownPct' && c['op'] !== 'LTE') ? 'GTE' : 'LTE',
      pass: typeof c['pass'] === 'boolean' ? c['pass'] : null,
    };
  });
}

function toSummary(s: Rec, checks: readonly RunCheck[], result: Rec | null): RunSummary {
  const profitable = checks.find((c) => c.key === 'profitableInstrumentsPct')?.value ?? null;
  const stability = result && isDto(result['paramStability']) ? num(result['paramStability']['score']) : null;
  return {
    cagrPct: num(s['cagrPct']),
    maxDrawdownPct: num(s['maxDrawdownPct']),
    profitableInstrumentsPct: num(s['profitableInstrumentsPct']) ?? profitable,
    totalTrades: num(s['totalTrades']) ?? num(s['trades']),
    expectancyR: num(s['expectancyR']),
    paramStability: num(s['paramStability']) ?? stability ?? num(s['stability']),
  };
}

/** Dựng số liệu chi tiết từ `result` của BE: đường vốn, theo năm, theo cửa sổ và lý do thoát. */
function toBeMetrics(result: Rec): RunMetrics {
  return {
    curve: toCurve(dtoList(result['equityCurve'])),
    byYear: dtoList(result['yearly']).map((y): YearRow => ({ year: num(y['year']) ?? 0, trades: num(y['trades']) ?? 0, totalR: num(y['totalR']), returnPct: num(y['returnPct']) ?? 0 })),
    byWindow: dtoList(result['windows']).map((w): WindowRow => {
      const m = isDto(w['testMetrics']) ? w['testMetrics'] : {};
      return { window: String(w['index'] ?? ''), from: String(w['testFrom'] ?? ''), to: String(w['testTo'] ?? ''), returnPct: num(m['cagrPct']) ?? 0, trades: num(m['trades']) ?? 0 };
    }),
    stability: dtoList(result['stability']).map((x) => toStabilityRow(x, dto(result['liveParams']))),
    exitReasons: toExitReasons(result['exitReasons']),
  };
}

/** BE trả `{param, values[], cv}`: giá trị đang chạy lấy từ `liveParams`, độ ổn định là `1 − cv`. */
function toStabilityRow(x: Rec, live: Rec): StabilityRow {
  const param = String(x['param']);
  const values = Array.isArray(x['values']) ? x['values'] : [];
  const chosen = (live[param] ?? x['chosen'] ?? values[values.length - 1] ?? '') as number | string;
  const cv = num(x['cv']);
  return { param, chosen, stability: num(x['stability']) ?? (cv === null ? 0 : Math.round(Math.max(0, Math.min(1, 1 - cv)) * 100) / 100) };
}

function toCurve(points: Rec[]): CurvePoint[] {
  let peak = 0;
  return points.map((p) => {
    const equity = num(p['equity']) ?? 0;
    peak = Math.max(peak, equity);
    return { t: String(p['time'] ?? p['t']), equity, drawdownPct: peak > 0 ? ((peak - equity) / peak) * 100 : 0 };
  });
}

function toExitReasons(raw: unknown): readonly ExitReasonRow[] {
  if (Array.isArray(raw)) return list<ExitReasonRow>(raw);
  if (!isDto(raw)) return [];
  const total = Object.values(raw).reduce<number>((a, v) => a + (num(v) ?? 0), 0);
  return Object.entries(raw).map(([reason, v]) => ({ reason, count: num(v) ?? 0, sharePct: total > 0 ? ((num(v) ?? 0) / total) * 100 : 0 }));
}

export function toRunMetrics(d: Rec | null | undefined): RunMetrics {
  return {
    curve: list<CurvePoint>(d?.['curve']),
    byYear: list<YearRow>(d?.['byYear']),
    byWindow: list<WindowRow>(d?.['byWindow']),
    stability: list<StabilityRow>(d?.['stability']),
    exitReasons: list<ExitReasonRow>(d?.['exitReasons']),
  };
}

export function toInstrumentStat(d: Rec): InstrumentStat {
  return {
    instrumentId: String(d['instrumentId']),
    trades: num(d['trades']) ?? 0,
    winRatePct: num(d['winRatePct']) ?? num(d['winRate']) ?? 0,
    avgR: num(d['avgR']) ?? 0,
    totalR: num(d['totalR']) ?? 0,
  };
}

/** `TradeResponse` của BE → `Trade`: BE đặt tên `n`, `entry`, `exit`, `stopLoss`, `takeProfit`, `entryTime`, `exitTime`. */
export function toTrade(d: Rec): Trade {
  return {
    tradeNo: num(d['n']) ?? 0,
    instrumentId: String(d['instrumentId']),
    side: d['side'] === 'BUY' ? 'BUY' : 'SELL',
    entryAt: String(d['entryTime']),
    exitAt: String(d['exitTime']),
    entryPrice: num(d['entry']) ?? 0,
    exitPrice: num(d['exit']) ?? 0,
    sl: num(d['sl']) ?? num(d['stopLoss']) ?? 0,
    tp: num(d['tp']) ?? num(d['takeProfit']),
    r: num(d['r']) ?? 0,
    exitReason: String(d['exitReason'] ?? ''),
    barsHeld: num(d['barsHeld']) ?? 0,
  };
}

/** Các chiều của phân tích lệnh thua mà một lệnh tự cho biết qua `context` lúc vào lệnh. */
const TRADE_GROUP_DIMENSIONS = ['htfTrend', 'volRegime', 'dow', 'hourUtc'] as const;

export function toTradeDetail(d: Rec): TradeDetail {
  const context = dto(d['context']);
  const groups = TRADE_GROUP_DIMENSIONS.flatMap((dimension) => {
    const v = context[dimension];
    return typeof v === 'string' || typeof v === 'number' ? [{ dimension, bucket: String(v), label: String(v), count: null }] : [];
  });
  return { ...toTrade(d), mfeR: num(d['mfeR']), maeR: num(d['maeR']), groups };
}

/** `dimensions` của BE là map `tên chiều → các nhóm`. */
export function toLossAnalysis(d: Rec | null | undefined): LossAnalysis {
  const dimensions = Object.entries(dto(d?.['dimensions'])).map(([dimension, buckets]) => ({
    dimension,
    groups: dtoList(buckets).map((b) => ({
      bucket: String(b['value']),
      label: String(b['value']),
      count: num(b['trades']) ?? 0,
      winRatePct: num(b['winRatePct']) ?? 0,
      avgR: num(b['avgR']) ?? 0,
      totalR: num(b['totalR']) ?? 0,
      shareOfLossesPct: num(b['pctOfLosses']) ?? 0,
    })),
  }));
  const findings = dtoList(d?.['findings']).map((f) => ({
    dimension: String(f['dimension']),
    bucket: String(f['value']),
    trades: num(f['trades']) ?? 0,
    avgR: num(f['avgR']) ?? 0,
    overallAvgR: num(f['overallAvgR']) ?? 0,
  }));
  return { dimensions, findings };
}
