import { isDto } from '../dto';
import { RUN_MODE, RUN_STATUS, SETUP_STATUS, oneOf } from '../status';
import type { RunMode, RunStatus, SetupStatus } from '../status';
import type {

  DeltaVsPrevious,
  FailedCheck,
  LatestRunSummary,
  LiveVsBacktest,
  SetupCounts,
  SetupDetail,
  SetupRow,
  SetupVersion,
} from './setup.model';

const num = (v: unknown): number | null => (typeof v === 'number' && Number.isFinite(v) ? v : null);
const str = (v: unknown): string | null => (typeof v === 'string' ? v : null);

type Rec = Record<string, unknown>;

function toDelta(v: unknown): DeltaVsPrevious | null {
  if (!isDto(v)) return null;
  const d = v;
  const cagr = num(d['cagrPct']);
  const dd = num(d['maxDrawdownPct']);
  return cagr === null || dd === null ? null : { cagrPct: cagr, maxDrawdownPct: dd };
}

function toLatestRun(v: unknown): LatestRunSummary | null {
  if (!isDto(v)) return null;
  const r = v;
  const runId = r['runId'];
  if (typeof runId !== 'string') return null;
  return {
    runId,
    version: num(r['version']) ?? 0,
    mode: (oneOf(RUN_MODE, r['mode']) ?? 'QUICK') as RunMode,
    status: (oneOf(RUN_STATUS, r['status']) ?? 'DONE') as RunStatus,
    pass: typeof r['pass'] === 'boolean' ? r['pass'] : null,
    progressPct: num(r['progressPct']),
    failedChecks: ((r['failedChecks'] as Rec[] | undefined) ?? []).map(
      (c): FailedCheck => ({ name: String(c['name']), threshold: num(c['threshold']), actual: num(c['actual']) }),
    ),
    cagrPct: num(r['cagrPct']),
    maxDrawdownPct: num(r['maxDrawdownPct']),
    profitableInstrumentsPct: num(r['profitableInstrumentsPct']),
    totalTrades: num(r['totalTrades']),
    deltaVsPrevious: toDelta(r['deltaVsPrevious']),
  };
}

export function toSetupRow(d: Rec): SetupRow {
  const live = d['live30d'] as Rec | null | undefined;
  return {
    code: String(d['code']),
    side: d['side'] === 'BUY' ? 'BUY' : 'SELL',
    status: (oneOf(SETUP_STATUS, d['status']) ?? 'DRAFT') as SetupStatus,
    approvedVersion: num(d['approvedVersion']),
    latestVersion: num(d['latestVersion']) ?? 1,
    latestRun: toLatestRun(d['latestRun']),
    live30d: live ? { signals: num(live['signals']) ?? 0, totalR: num(live['totalR']) ?? 0 } : null,
    threadsAwaitingAi: num(d['threadsAwaitingAi']) ?? 0,
  };
}

export function toSetupCounts(d: Rec | null | undefined): SetupCounts | null {
  if (!d) return null;
  return {
    approved: num(d['approved']) ?? 0,
    total: num(d['total']) ?? 0,
    latestPass: num(d['latestPass']) ?? 0,
    live30Signals: num(d['live30Signals']) ?? 0,
    live30R: num(d['live30R']) ?? 0,
    awaitingAiThreads: num(d['awaitingAiThreads']) ?? 0,
  };
}

export function toSetupVersion(d: Rec): SetupVersion {
  const best = d['bestRun'] as Rec | null | undefined;
  return {
    version: num(d['version']) ?? 0,
    status: (oneOf(SETUP_STATUS, d['status']) ?? 'DRAFT') as SetupStatus,
    changeSummary: str(d['changeSummary']),
    createdAt: str(d['createdAt']),
    bestRun: best && typeof best['runId'] === 'string' ? { runId: best['runId'], cagrPct: num(best['cagrPct']) } : null,
    liveParams: d['liveParams'] && typeof d['liveParams'] === 'object' ? (d['liveParams'] as Record<string, number | string>) : null,
    approvedRunId: str(d['approvedRunId']),
  };
}

export function toSetupDetail(d: Rec): SetupDetail {
  return {
    code: String(d['code']),
    side: d['side'] === 'BUY' ? 'BUY' : 'SELL',
    status: (oneOf(SETUP_STATUS, d['status']) ?? 'DRAFT') as SetupStatus,
    approvedVersion: num(d['approvedVersion']),
    latestVersion: num(d['latestVersion']) ?? 1,
    spec: (d['spec'] as Record<string, unknown>) ?? {},
  };
}

export function toLiveVsBacktest(d: Rec | null | undefined): LiveVsBacktest {
  return {
    signals: num(d?.['signals']) ?? 0,
    rows: ((d?.['rows'] as Rec[] | undefined) ?? []).map((r) => ({
      metric: String(r['metric']),
      live: num(r['live']),
      outOfSample: num(r['outOfSample']),
    })),
  };
}
