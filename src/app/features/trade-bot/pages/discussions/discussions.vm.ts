import type { Thread } from '../../models/thread/thread.model';
import type { AiAssessment, ThreadStatus } from '../../models/status';

export interface ThreadGroupVm {
  readonly setupCode: string;
  readonly threads: readonly Thread[];
  readonly total: number;
  readonly awaiting: number;
  readonly replied: number;
  /** Key i18n của dòng tóm tắt + tham số. */
  readonly summaryKey: string;
  readonly summaryParams: Readonly<Record<string, number>>;
}

/** Gom theo setup, giữ thứ tự setup xuất hiện đầu tiên trong danh sách. */
export function toThreadGroups(threads: readonly Thread[]): ThreadGroupVm[] {
  const map = new Map<string, Thread[]>();
  for (const t of threads) {
    const list = map.get(t.setupCode);
    if (list) list.push(t);
    else map.set(t.setupCode, [t]);
  }
  return [...map.entries()].map(([setupCode, list]) => {
    const awaiting = list.filter((t) => t.status === 'AWAITING_AI').length;
    const replied = list.filter((t) => t.status === 'AI_REPLIED').length;
    return {
      setupCode,
      threads: list,
      total: list.length,
      awaiting,
      replied,
      summaryKey: 'tradeBot.discussions.groupSummary',
      summaryParams: { total: list.length, awaiting, replied },
    };
  });
}

export const DEFAULT_STATUSES = 'AWAITING_AI,AI_REPLIED';
export const STATUS_FILTERS: readonly { readonly value: string; readonly labelKey: string }[] = [
  { value: DEFAULT_STATUSES, labelKey: 'tradeBot.discussions.status.open' },
  { value: 'AWAITING_AI', labelKey: 'tradeBot.threadStatus.AWAITING_AI' },
  { value: 'AI_REPLIED', labelKey: 'tradeBot.threadStatus.AI_REPLIED' },
  { value: 'RESOLVED', labelKey: 'tradeBot.threadStatus.RESOLVED' },
];
const VALID: ReadonlySet<string> = new Set(['AWAITING_AI', 'AI_REPLIED', 'RESOLVED']);
const DAYS = [7, 30, 90];

export interface DiscussionCriteria {
  status: string;
  setupCode: string | null;
  runId: string | null;
  days: number | null;
  page: number;
  size: number;
}

export const DISCUSSIONS_PAGE_SIZE = 20;

/** Đọc bộ lọc từ query; trạng thái sai/thiếu thì dùng mặc định `AWAITING_AI,AI_REPLIED`. */
export function criteriaFromQuery(q: { get(k: string): string | null }): DiscussionCriteria {
  const raw = q.get('status');
  const parts = (raw ?? '').split(',').filter((s) => VALID.has(s));
  const page = Number(q.get('page'));
  const days = Number(q.get('days'));
  return {
    status: parts.length > 0 ? parts.join(',') : DEFAULT_STATUSES,
    setupCode: q.get('setupCode') || null,
    runId: q.get('runId') || null,
    days: DAYS.includes(days) ? days : null,
    page: Number.isInteger(page) && page > 0 ? page : 0,
    size: DISCUSSIONS_PAGE_SIZE,
  };
}

export type AssessmentTone = 'ok' | 'warn' | 'bad';
export const ASSESSMENT_META: Record<AiAssessment, { readonly tone: AssessmentTone; readonly labelKey: string }> = {
  SUPPORTED: { tone: 'ok', labelKey: 'tradeBot.discussions.assessment.SUPPORTED' },
  PARTIAL: { tone: 'warn', labelKey: 'tradeBot.discussions.assessment.PARTIAL' },
  NOT_SUPPORTED: { tone: 'bad', labelKey: 'tradeBot.discussions.assessment.NOT_SUPPORTED' },
};

/** Chỉ AWAITING_AI mới gửi được cho AI; chỉ AI_REPLIED mới chốt được. */
export const canSendToAi = (s: ThreadStatus): boolean => s === 'AWAITING_AI';
export const canResolve = (s: ThreadStatus): boolean => s === 'AI_REPLIED';

/** Comment đầu tiên của người dùng (hoặc tin đầu nếu không có). */
export function firstComment(t: Thread): string {
  return (t.messages.find((m) => m.authorType === 'USER') ?? t.messages[0])?.body ?? '';
}
