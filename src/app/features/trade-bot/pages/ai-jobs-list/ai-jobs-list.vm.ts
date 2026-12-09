import type { TableConfig } from '@shared/ui/patterns/table/table-config.model';
import type { AiJob, AiJobSearchCriteria } from '../../models/ai-job/ai-job.model';
import { AI_JOB_STATUS, AI_JOB_TYPE } from '../../models/status';
import type { AiJobStatus, AiJobType } from '../../models/status';
import { TRADE_BOT_ROUTES } from '../../trade-bot.constants';

export interface JobTargetVm {
  /** Key i18n hoặc văn bản thuần (nếu `key` null). */
  readonly key: string | null;
  readonly text: string;
  readonly params: Readonly<Record<string, string | number>>;
  readonly link: string | null;
  readonly queryParams: Record<string, string> | null;
}

export interface HrefVm {
  readonly path: string;
  readonly queryParams: Record<string, string> | null;
}

const str = (v: unknown): string => (typeof v === 'string' ? v : '');
const cut = (t: string, n: number): string => (t.length > n ? `${t.slice(0, n - 1)}…` : t);

/** Đối tượng của job để hiển thị và liên kết. */
export function toTargetVm(job: Pick<AiJob, 'type' | 'target'>): JobTargetVm {
  const t = job.target;
  switch (job.type) {
    case 'REVIEW_RUN': {
      const runId = str(t['runId']);
      return { key: null, text: runId, params: {}, link: runId ? TRADE_BOT_ROUTES.run(runId).path : null, queryParams: null };
    }
    case 'REPLY_THREADS': {
      const ids = Array.isArray(t['threadIds']) ? (t['threadIds'] as unknown[]) : [];
      return t['scope'] === 'ALL_AWAITING'
        ? { key: 'tradeBot.aiJobs.target.allAwaiting', text: '', params: {}, link: TRADE_BOT_ROUTES.discussions, queryParams: null }
        : { key: 'tradeBot.aiJobs.target.threads', text: '', params: { count: ids.length }, link: TRADE_BOT_ROUTES.discussions, queryParams: null };
    }
    case 'COMPARE_RUNS': {
      const a = str(t['runA']);
      const b = str(t['runB']);
      const l = a && b ? TRADE_BOT_ROUTES.compare(a, b) : null;
      return { key: null, text: `${a} ↔ ${b}`, params: {}, link: l ? l.path : null, queryParams: l?.queryParams ? { ...l.queryParams } : null };
    }
    case 'DRAFT_RULE':
      return { key: null, text: cut(str(t['description']), 60), params: {}, link: null, queryParams: null };
    case 'EXPLORE_IDEA':
      return { key: null, text: cut(str(t['idea']), 60), params: {}, link: null, queryParams: null };
  }
}

/** Thời lượng chạy: từ lúc bắt đầu đến lúc kết thúc (hoặc `now` nếu còn chạy); chưa bắt đầu → null. */
export function jobDurationMs(job: Pick<AiJob, 'startedAt' | 'finishedAt'>, now: number): number | null {
  if (!job.startedAt) return null;
  const start = Date.parse(job.startedAt);
  const end = job.finishedAt ? Date.parse(job.finishedAt) : now;
  return Number.isFinite(start) && Number.isFinite(end) && end >= start ? end - start : null;
}

/** Link tới đối tượng agent đã tạo hoặc sửa. */
export function resultHref(job: Pick<AiJob, 'target'>, link: { kind: string; ref: string }): HrefVm | null {
  const runId = str(job.target['runId']);
  if (link.kind === 'REVIEW' && runId) return { path: TRADE_BOT_ROUTES.run(runId).path, queryParams: { tab: 'review' } };
  if (link.kind === 'THREAD') return { path: TRADE_BOT_ROUTES.discussions, queryParams: null };
  return null;
}

const DAYS = [1, 7, 30];
export const AI_JOBS_PAGE_SIZE = 10;

export function criteriaFromQuery(q: { get(k: string): string | null }): AiJobSearchCriteria {
  const type = q.get('type');
  const status = q.get('status');
  const page = Number(q.get('page'));
  const days = Number(q.get('days'));
  return {
    type: AI_JOB_TYPE.includes(type as AiJobType) ? (type as AiJobType) : null,
    status: AI_JOB_STATUS.includes(status as AiJobStatus) ? (status as AiJobStatus) : null,
    days: DAYS.includes(days) ? days : null,
    page: Number.isInteger(page) && page > 0 ? page : 0,
    size: AI_JOBS_PAGE_SIZE,
  };
}

export function buildJobsTableConfig(): TableConfig<AiJob> {
  return {
    rowKey: (j) => j.id,
    mobileLayout: 'cards',
    emptyTitle: 'tradeBot.aiJobs.empty.title',
    emptyDescription: 'tradeBot.aiJobs.empty.description',
    rowClass: (j) => (j.status === 'FAILED' || j.status === 'TIMED_OUT' ? 'is-danger' : null),
    columns: [
      { key: 'type', header: 'tradeBot.aiJobs.col.type', type: 'custom', customTemplateKey: 'type', mobilePriority: 1 },
      { key: 'target', header: 'tradeBot.aiJobs.col.target', type: 'custom', customTemplateKey: 'target', mobilePriority: 2 },
      { key: 'status', header: 'tradeBot.aiJobs.col.status', type: 'custom', customTemplateKey: 'status', mobilePriority: 3 },
      { key: 'createdBy', header: 'tradeBot.aiJobs.col.createdBy', type: 'text', value: (j) => j.createdBy ?? '—', hideBelow: 'lg' },
      { key: 'startedAt', header: 'tradeBot.aiJobs.col.startedAt', type: 'custom', customTemplateKey: 'startedAt', hideBelow: 'md' },
      { key: 'duration', header: 'tradeBot.aiJobs.col.duration', type: 'custom', customTemplateKey: 'duration', align: 'end', mono: true, hideBelow: 'md' },
      { key: 'calls', header: 'tradeBot.aiJobs.col.calls', type: 'number', value: (j) => `${j.usage.apiCalls}/${j.limits.apiCalls}`, align: 'end', mono: true, hideBelow: 'lg' },
      { key: 'backtests', header: 'tradeBot.aiJobs.col.backtests', type: 'number', value: (j) => (j.limits.backtests > 0 ? `${j.usage.backtests}/${j.limits.backtests}` : '—'), align: 'end', mono: true, hideBelow: 'xl' },
    ],
  };
}
