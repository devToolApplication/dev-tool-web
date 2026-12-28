import type {
  ChapterState,
  ChapterStatusRow,
  ChapterWaiting,
  ChapterWaitingReason,
  ReviewReason,
} from './novel.model';

type Dto = Record<string, unknown>;
const dto = (v: unknown): Dto => (typeof v === 'object' && v !== null && !Array.isArray(v) ? (v as Dto) : {});
const str = (v: unknown): string => (typeof v === 'string' ? v : '');
const num = (v: unknown): number => (typeof v === 'number' && Number.isFinite(v) ? v : 0);
const WAITING_REASONS: readonly ChapterWaitingReason[] = ['MODEL_UNAVAILABLE', 'AI_RETRY'];
const isWaitingReason = (value: unknown): value is ChapterWaitingReason =>
  typeof value === 'string' && WAITING_REASONS.some((reason) => reason === value);
const isValidUntil = (value: unknown): value is string | null =>
  value === null ||
  (typeof value === 'string' && value.length > 0 && Number.isFinite(Date.parse(value)));

export function toChapterWaiting(raw: unknown): ChapterWaiting | null {
  const waiting = dto(raw);
  const stepName = waiting['stepName'];
  const reason = waiting['reason'];
  const until = waiting['until'];
  if (typeof stepName !== 'string' || !isWaitingReason(reason) || !isValidUntil(until)) {
    return null;
  }

  return { stepName, reason, until };
}

export function toChapterStatusRow(raw: unknown): ChapterStatusRow {
  const d = dto(raw);
  const waiting = toChapterWaiting(d['waiting']);
  return {
    chapterId: str(d['chapterId']),
    title: str(d['title']),
    position: num(d['position']),
    segmentCount: num(d['segmentCount']),
    state: (str(d['state']) || 'NOT_TRANSLATED') as ChapterState,
    ...(d['reason'] ? { reason: str(d['reason']) as ReviewReason } : {}),
    ...(d['step'] ? { step: str(d['step']) as ChapterStatusRow['step'] } : {}),
    ...(typeof d['stepName'] === 'string' ? { stepName: d['stepName'] } : {}),
    ...(waiting ? { waiting } : {}),
    issueCount: num(d['issueCount']),
    hasTranslation: d['hasTranslation'] === true,
    ...(d['queued'] === true ? { queued: true } : {}),
    ...(typeof d['memoryDone'] === 'number' ? { memoryDone: d['memoryDone'] } : {}),
    ...(typeof d['memoryTotal'] === 'number' && Number.isFinite(d['memoryTotal'])
      ? { memoryTotal: d['memoryTotal'] }
      : {}),
  };
}
