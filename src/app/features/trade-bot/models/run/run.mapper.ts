import { RUN_MODE, RUN_STATUS, oneOf } from '../status';
import type { RunMode, RunStatus } from '../status';
import type { CurvePoint, ExitReasonRow, InstrumentStat, LossAnalysis, LossDimension, LossFinding, Run, RunCheck, RunMetrics, StabilityRow, Trade, TradeDetail, WindowRow, YearRow } from './run.model';
import { dtoList, isDto, list } from '../dto';

type Rec = Record<string, unknown>;
const num = (v: unknown): number | null => (typeof v === 'number' && Number.isFinite(v) ? v : null);
const str = (v: unknown): string | null => (typeof v === 'string' ? v : null);

export function toRun(d: Rec): Run {
  const s = d['summary'] as Rec | null | undefined;
  return {
    runId: String(d['runId']),
    setupCode: String(d['setupCode'] ?? ''),
    version: num(d['version']) ?? 0,
    mode: (oneOf(RUN_MODE, d['mode']) ?? 'QUICK') as RunMode,
    status: (oneOf(RUN_STATUS, d['status']) ?? 'QUEUED') as RunStatus,
    pass: typeof d['pass'] === 'boolean' ? d['pass'] : null,
    progressPct: num(d['progressPct']),
    from: str(d['from']),
    to: str(d['to']),
    instrumentCount: num(d['instrumentCount']),
    paramSetCount: num(d['paramSetCount']),
    finishedAt: str(d['finishedAt']),
    checks: ((d['checks'] as Rec[] | undefined) ?? []).map(
      (c): RunCheck => ({ key: String(c['key']), value: num(c['value']), threshold: num(c['threshold']), op: c['op'] === 'GTE' ? 'GTE' : 'LTE' }),
    ),
    summary: s
      ? {
          cagrPct: num(s['cagrPct']),
          maxDrawdownPct: num(s['maxDrawdownPct']),
          profitableInstrumentsPct: num(s['profitableInstrumentsPct']),
          totalTrades: num(s['totalTrades']),
          expectancyR: num(s['expectancyR']),
          paramStability: num(s['paramStability']),
        }
      : null,
    metrics: isDto(d['metrics']) ? toRunMetrics(d['metrics']) : null,
    instrumentStats: dtoList(d['instrumentStats']).map(toInstrumentStat),
    errorMessage: str(d['errorMessage']),
  };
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
    winRatePct: num(d['winRatePct']) ?? 0,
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
    sl: num(d['stopLoss']) ?? 0,
    tp: num(d['takeProfit']),
    r: num(d['r']) ?? 0,
    exitReason: String(d['exitReason'] ?? ''),
    barsHeld: num(d['barsHeld']) ?? 0,
  };
}

/** BE chưa trả nhóm lệnh tương tự nên `groups` luôn rỗng. */
export function toTradeDetail(d: Rec): TradeDetail {
  return { ...toTrade(d), mfeR: num(d['mfeR']), maeR: num(d['maeR']), groups: [] };
}

export function toLossAnalysis(d: Rec | null | undefined): LossAnalysis {
  return { dimensions: list<LossDimension>(d?.['dimensions']), findings: list<LossFinding>(d?.['findings']) };
}
