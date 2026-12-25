import type {
  ChapterReading,
  ReadingIssue,
  ReadingSegment,
  ReviewNote,
} from '../../models/reading.model';
import { isOpenNote } from '../../models/reading.model';

export { isOpenNote } from '../../models/reading.model';

export const SEVERITY_FILTERS = ['ALL', 'SERIOUS', 'MINOR'] as const;
export type SeverityFilter = (typeof SEVERITY_FILTERS)[number];

export interface MarkedSegment {
  readonly segment: ReadingSegment;
  readonly position: number;
  readonly notes: ReviewNote[];
  readonly mark: number;
}

export function notesFor(reading: ChapterReading, segmentId: string): ReviewNote[] {
  return reading.notes.filter((note) => note.segmentId === segmentId);
}

export function hasOpenNotes(reading: ChapterReading, segmentId: string): boolean {
  return notesFor(reading, segmentId).some(isOpenNote);
}

/** Ghi chú cho câu không còn trong chương vẫn phải thấy được. */
export function orphanNotes(reading: ChapterReading): ReviewNote[] {
  const ids = new Set(reading.segments.map((segment) => segment.id));
  return reading.notes.filter((note) => !ids.has(note.segmentId));
}

/** Các câu có lỗi, có ghi chú, hoặc đang chọn: hiện ở cột bên phải, đánh số theo thứ tự. */
export function markedSegments(reading: ChapterReading, activeId: string | null): MarkedSegment[] {
  return reading.segments
    .map((segment, index) => ({
      segment,
      position: index + 1,
      notes: notesFor(reading, segment.id),
    }))
    .filter(
      (entry) =>
        entry.segment.issues.length || entry.notes.some(isOpenNote) || entry.segment.id === activeId,
    )
    .map((entry, index) => ({ ...entry, mark: index + 1 }));
}

export function visibleIssues(
  issues: readonly ReadingIssue[],
  filter: SeverityFilter,
): readonly ReadingIssue[] {
  return filter === 'ALL'
    ? issues
    : issues.filter((issue) => (issue.severity === 'MINOR') === (filter === 'MINOR'));
}

export function issueCount(reading: ChapterReading): number {
  return (
    reading.segments.reduce((total, segment) => total + segment.issues.length, 0) +
    reading.otherIssues.length +
    reading.notes.filter(isOpenNote).length
  );
}

/** "Chương 1: Tên" → "Chương 1" cho thanh công cụ; tên đầy đủ nằm trên đầu bản dịch. */
export function shortTitle(title: string): string {
  return title.split(/[:：]/)[0];
}

export function hasTranslation(reading: ChapterReading): boolean {
  return reading.segments.some((segment) => segment.translated !== null);
}
