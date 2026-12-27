import type { ChapterState, ReviewReason } from './novel.model';
import type { Approval, ChapterReading, ReadingIssue, ReadingSegment, ReviewNote, MemoryStep } from './reading.model';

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

function toNote(raw: unknown): ReviewNote {
  const d = dto(raw);
  return {
    id: str(d['id']),
    segmentId: str(d['segmentId']),
    quote: nullable(d['quote']),
    text: str(d['text']),
    author: str(d['author']),
    status: (str(d['status']) || 'UNSENT') as ReviewNote['status'],
    ...(typeof d['followed'] === 'boolean' ? { followed: d['followed'] } : {}),
    ...(d['qaComment'] ? { qaComment: str(d['qaComment']) } : {}),
  };
}

function toApproval(raw: unknown): Approval | null {
  if (!raw) return null;
  const d = dto(raw);
  return { approvedBy: str(d['approvedBy']), approvedAt: str(d['approvedAt']), memory: (str(d['memory']) || 'DONE') as Approval['memory'] };
}

function toMemoryStep(raw: unknown): MemoryStep {
  const d = dto(raw);
  const name = dto(d['name']);
  const localizedName =
    typeof name['vi'] === 'string' && typeof name['en'] === 'string'
      ? { vi: name['vi'], en: name['en'] }
      : undefined;
  return {
    step: str(d['step']) as MemoryStep['step'],
    status: str(d['status']) as MemoryStep['status'],
    ...(localizedName ? { name: localizedName } : {}),
  };
}

export function toChapterReading(raw: unknown): ChapterReading {
  const d = dto(raw);
  return {
    chapterId: str(d['chapterId']),
    title: str(d['title']),
    state: (str(d['state']) || 'NOT_TRANSLATED') as ChapterState,
    ...(d['reason'] ? { reason: str(d['reason']) as ReviewReason } : {}),
    ...(typeof d['stepName'] === 'string' ? { stepName: d['stepName'] } : {}),
    reviewed: d['reviewed'] === true,
    prevChapterId: nullable(d['prevChapterId']),
    nextChapterId: nullable(d['nextChapterId']),
    segments: list(d['segments']).map(toSegment),
    otherIssues: list(d['otherIssues']).map(toIssue),
    running: d['running'] === true,
    ...(d['queued'] === true ? { queued: true } : {}),
    draftJobId: nullable(d['draftJobId']),
    notes: list(d['notes']).map(toNote),
    approval: toApproval(d['approval']),
    memory: Array.isArray(d['memory'])
      ? d['memory'].map(toMemoryStep)
      : null,
  };
}
