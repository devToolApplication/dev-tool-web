/** Tiền tố selector component của feature: `tb-`. */
export const TRADE_BOT_SELECTOR_PREFIX = 'tb';

export interface TradeBotLink {
  readonly path: string;
  readonly queryParams: Record<string, string> | null;
}

const ROOT = '/trade-bot';
const seg = (value: string): string => encodeURIComponent(value);
const link = (path: string, query?: Record<string, string>): TradeBotLink => ({
  path,
  queryParams: query && Object.keys(query).length ? query : null,
});

/** Đường dẫn các màn Trade Bot. Hàm có query trả `TradeBotLink` (dùng với routerLink + queryParams). */
export const TRADE_BOT_ROUTES = {
  root: ROOT,
  setups: `${ROOT}/setups`,
  setupNew: `${ROOT}/setups/new`,
  setup: (code: string): string => `${ROOT}/setups/${seg(code)}`,
  run: (runId: string, query?: Record<string, string>): TradeBotLink => link(`${ROOT}/runs/${seg(runId)}`, query),
  discussions: `${ROOT}/discussions`,
  aiJobs: `${ROOT}/ai-jobs`,
  aiJob: (id: string): string => `${ROOT}/ai-jobs/${seg(id)}`,
  chart: (query?: Record<string, string>): TradeBotLink => link(`${ROOT}/chart`, query),
  compare: (a: string, b: string): TradeBotLink => link(`${ROOT}/runs/compare`, { a, b }),
  signals: `${ROOT}/signals`,
  rules: `${ROOT}/rules`,
  rule: (code: string): string => `${ROOT}/rules/${seg(code)}`,
  rulePreview: (code: string): string => `${ROOT}/rules/${seg(code)}/preview`,
  experiments: `${ROOT}/experiments`,
  experiment: (id: string): string => `${ROOT}/experiments/${seg(id)}`,
  instruments: `${ROOT}/instruments`,
  operations: `${ROOT}/operations`,
} as const;
