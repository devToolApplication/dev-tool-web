import type { DraftSetupRef, Experiment, ExperimentDetail, ExperimentNote, LeaderboardRow, WalkForwardConfig } from './experiment.model';

type Dto = Record<string, unknown>;
const num = (v: unknown): number | null => (typeof v === 'number' && Number.isFinite(v) ? v : null);
const str = (v: unknown, d = ''): string => (typeof v === 'string' ? v : d);
const obj = (v: unknown): Dto => (v && typeof v === 'object' ? (v as Dto) : {});

/** Mapper viết tay: trường thiếu có giá trị an toàn, không làm vỡ giao diện. */
export function toExperiment(d: Dto): Experiment {
  const b = obj(d['budget']);
  const s = d['runsSummary'] ? obj(d['runsSummary']) : null;
  return {
    id: str(d['id']),
    title: str(d['title']),
    intent: str(d['intent']),
    status: d['status'] === 'CLOSED' ? 'CLOSED' : 'OPEN',
    budget: { maxRuns: num(b['maxRuns']) ?? 0, used: num(b['used']) ?? 0, maxConcurrent: num(b['maxConcurrent']) ?? 0 },
    runsSummary: s ? { pass: num(s['pass']) ?? 0, running: num(s['running']) ?? 0, total: num(s['total']) ?? 0 } : null,
    createdAt: str(d['createdAt']),
    activeJobId: typeof d['aiJobId'] === 'string' ? d['aiJobId'] : null,
  };
}

export function toExperimentDetail(d: Dto): ExperimentDetail {
  const wf = d['walkForward'] ? obj(d['walkForward']) : null;
  const walkForward: WalkForwardConfig | null = wf ? { trainMonths: num(wf['trainMonths']) ?? 0, testMonths: num(wf['testMonths']) ?? 0, stepMonths: num(wf['stepMonths']) ?? 0, mode: str(wf['mode']) } : null;
  const notes: ExperimentNote[] | null = Array.isArray(d['notes']) ? (d['notes'] as Dto[]).map((n) => ({ at: str(n['at']), text: str(n['text']) })) : null;
  const draftSetups: DraftSetupRef[] | null = Array.isArray(d['draftSetups']) ? (d['draftSetups'] as Dto[]).map((x) => ({ code: str(x['code']), version: num(x['version']) ?? 0 })) : null;
  return { ...toExperiment(d), criteria: d['criteria'] && typeof d['criteria'] === 'object' ? (d['criteria'] as Dto) : null, walkForward, notes, draftSetups };
}

/** Bảng xếp hạng BE: `{variantsTried, items:[{runId, setupCode, metrics, failedChecks:[{name,...}]}]}`; vẫn nhận dạng phẳng cũ. */
export function toLeaderboardRow(d: Dto): LeaderboardRow {
  const setup = obj(d['setup']);
  const m = obj(d['metrics']);
  const pick = (k: string) => num(m[k] ?? d[k]);
  const failed = Array.isArray(d['failedChecks']) ? (d['failedChecks'] as unknown[]) : [];
  return {
    runId: str(d['runId']),
    setupCode: str(setup['code'] ?? d['setupCode']),
    version: num(setup['version'] ?? d['setupVersion'] ?? d['version']) ?? 0,
    mode: str(d['mode']),
    calmar: pick('calmar'),
    cagrPct: pick('cagrPct'),
    maxDrawdownPct: pick('maxDrawdownPct'),
    profitablePct: pick('profitablePct'),
    pass: d['pass'] === true,
    failedChecks: failed.map((c) => (typeof c === 'string' ? c : str(obj(c)['name']))).filter((c) => c !== ''),
  };
}

/** Nhận cả mảng phẳng (mock) lẫn `{items}` của BE. */
export function toLeaderboardRows(raw: unknown): LeaderboardRow[] {
  const items = Array.isArray(raw) ? raw : Array.isArray(obj(raw)['items']) ? (obj(raw)['items'] as unknown[]) : [];
  return items.map((i) => toLeaderboardRow(obj(i)));
}
