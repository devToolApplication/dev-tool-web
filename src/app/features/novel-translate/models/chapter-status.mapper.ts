import type { ChapterState, ChapterStatusRow, ReviewReason } from './novel.model';

type Dto = Record<string, unknown>;
const dto = (v: unknown): Dto => (typeof v === 'object' && v !== null && !Array.isArray(v) ? (v as Dto) : {});
const str = (v: unknown): string => (typeof v === 'string' ? v : '');
const num = (v: unknown): number => (typeof v === 'number' && Number.isFinite(v) ? v : 0);

export function toChapterStatusRow(raw: unknown): ChapterStatusRow {
  const d = dto(raw);
  return {
    chapterId: str(d['chapterId']),
    title: str(d['title']),
    position: num(d['position']),
    segmentCount: num(d['segmentCount']),
    state: (str(d['state']) || 'NOT_TRANSLATED') as ChapterState,
    ...(d['reason'] ? { reason: str(d['reason']) as ReviewReason } : {}),
    ...(d['step'] ? { step: str(d['step']) as ChapterStatusRow['step'] } : {}),
    ...(typeof d['stepName'] === 'string' ? { stepName: d['stepName'] } : {}),
    issueCount: num(d['issueCount']),
    hasTranslation: d['hasTranslation'] === true,
    ...(d['queued'] === true ? { queued: true } : {}),
    ...(typeof d['memoryDone'] === 'number' ? { memoryDone: d['memoryDone'] } : {}),
    ...(typeof d['memoryTotal'] === 'number' && Number.isFinite(d['memoryTotal'])
      ? { memoryTotal: d['memoryTotal'] }
      : {}),
  };
}
