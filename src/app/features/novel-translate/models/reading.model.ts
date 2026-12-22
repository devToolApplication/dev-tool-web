import type { ChapterState, ReviewReason } from './novel.model';

export interface ReadingIssue {
  readonly severity: 'BLOCKER' | 'MAJOR' | 'MINOR';
  readonly note: string;
}

export interface ReadingSegment {
  readonly id: string;
  readonly source: string;
  readonly translated: string | null;
  readonly issues: readonly ReadingIssue[];
}

export interface ChapterReading {
  readonly chapterId: string;
  readonly title: string;
  readonly state: ChapterState;
  readonly reason?: ReviewReason;
  /** false: bản đang xem chưa được QA chấm nên không có lỗi nào để bôi. */
  readonly reviewed: boolean;
  readonly prevChapterId: string | null;
  readonly nextChapterId: string | null;
  readonly segments: readonly ReadingSegment[];
  /** Lỗi QA trỏ tới câu không có trong chương. */
  readonly otherIssues: readonly ReadingIssue[];
}
