import type { ChapterState, ReviewReason } from './novel.model';
import type { ChapterReading, ReadingIssue, ReadingSegment } from './reading.model';

type Dto = Record<string, unknown>;
const dto = (v: unknown): Dto => (typeof v === 'object' && v !== null && !Array.isArray(v) ? (v as Dto) : {});
const str = (v: unknown): string => (typeof v === 'string' ? v : '');
const nullable = (v: unknown): string | null => (typeof v === 'string' ? v : null);
const list = (v: unknown): unknown[] => (Array.isArray(v) ? v : []);

function toIssue(raw: unknown): ReadingIssue {
  const d = dto(raw);
  return { severity: (str(d['severity']) || 'MAJOR') as ReadingIssue['severity'], note: str(d['note']) };
}

function toSegment(raw: unknown): ReadingSegment {
  const d = dto(raw);
  return { id: str(d['id']), source: str(d['source']), translated: nullable(d['translated']), issues: list(d['issues']).map(toIssue) };
}

export function toChapterReading(raw: unknown): ChapterReading {
  const d = dto(raw);
  return {
    chapterId: str(d['chapterId']),
    title: str(d['title']),
    state: (str(d['state']) || 'NOT_TRANSLATED') as ChapterState,
    ...(d['reason'] ? { reason: str(d['reason']) as ReviewReason } : {}),
    reviewed: d['reviewed'] === true,
    prevChapterId: nullable(d['prevChapterId']),
    nextChapterId: nullable(d['nextChapterId']),
    segments: list(d['segments']).map(toSegment),
    otherIssues: list(d['otherIssues']).map(toIssue),
  };
}
