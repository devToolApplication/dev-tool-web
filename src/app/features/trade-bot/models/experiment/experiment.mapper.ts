import type { DraftSetupRef, Experiment, ExperimentDetail, ExperimentNote, LeaderboardRow, WalkForwardConfig } from './experiment.model';

type Dto = Record<string, unknown>;
const num = (v: unknown): number | null => (typeof v === 'number' && Number.isFinite(v) ? v : null);
const str = (v: unknown, d = ''): string => (typeof v === 'string' ? v : d);
const obj = (v: unknown): Dto => (v && typeof v === 'object' ? (v as Dto) : {});

/** Mapper viết tay: trường thiếu có giá trị an toàn, không làm vỡ giao diện. */
export function toExperiment(d: Dto): Experiment {
  const b = obj(d['budget']);
  const s = obj(d['runsSummary']);
  return {
    id: str(d['id']),
    title: str(d['title']),
    intent: str(d['intent']),
    status: d['status'] === 'CLOSED' ? 'CLOSED' : 'OPEN',
    budget: { maxRuns: num(b['maxRuns']) ?? 0, used: num(b['used']) ?? 0, maxConcurrent: num(b['maxConcurrent']) ?? 0 },
    runsSummary: { pass: num(s['pass']) ?? 0, running: num(s['running']) ?? 0, total: num(s['total']) ?? 0 },
    createdAt: str(d['createdAt']),
    activeJobId: typeof d['activeJobId'] === 'string' ? d['activeJobId'] : null,
  };
}

export function toExperimentDetail(d: Dto): ExperimentDetail {
  const wf = d['walkForward'] ? obj(d['walkForward']) : null;
  const walkForward: WalkForwardConfig | null = wf ? { trainMonths: num(wf['trainMonths']) ?? 0, testMonths: num(wf['testMonths']) ?? 0, stepMonths: num(wf['stepMonths']) ?? 0, mode: str(wf['mode']) } : null;
  const notes: ExperimentNote[] | null = Array.isArray(d['notes']) ? (d['notes'] as Dto[]).map((n) => ({ at: str(n['at']), text: str(n['text']) })) : null;
  const draftSetups: DraftSetupRef[] = Array.isArray(d['draftSetups']) ? (d['draftSetups'] as Dto[]).map((x) => ({ code: str(x['code']), version: num(x['version']) ?? 0 })) : [];
  return { ...toExperiment(d), criteria: d['criteria'] && typeof d['criteria'] === 'object' ? (d['criteria'] as Dto) : null, walkForward, notes, draftSetups };
}

export function toLeaderboardRow(d: Dto): LeaderboardRow {
  const setup = obj(d['setup']);
  return {
    runId: str(d['runId']),
    setupCode: str(setup['code'] ?? d['setupCode']),
    version: num(setup['version'] ?? d['version']) ?? 0,
    mode: str(d['mode']),
    calmar: num(d['calmar']),
    cagrPct: num(d['cagrPct']),
    maxDrawdownPct: num(d['maxDrawdownPct']),
    profitablePct: num(d['profitablePct']),
    pass: d['pass'] === true,
    failedChecks: Array.isArray(d['failedChecks']) ? (d['failedChecks'] as unknown[]).filter((c): c is string => typeof c === 'string') : [],
  };
}
