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

export interface ReviewNote {
  readonly id: string;
  readonly segmentId: string;
  readonly quote: string | null;
  readonly text: string;
  readonly author: string;
  readonly status: 'UNSENT' | 'SENDING' | 'SENT';
  readonly followed?: boolean;
  readonly qaComment?: string;
}

export function isOpenNote(note: ReviewNote): boolean {
  return note.followed !== true;
}

export interface Approval {
  readonly approvedBy: string;
  readonly approvedAt: string;
  readonly memory: 'DONE' | 'RUNNING' | 'FAILED';
}

export interface MemoryStep {
  readonly step: 'CONTEXT' | 'SUMMARY' | 'RELATIONS' | 'EVENTS' | 'TERMS';
  readonly status: 'DONE' | 'RUNNING' | 'FAILED' | 'WAITING';
  readonly name?: Readonly<{ vi: string; en: string }>;
}

export interface ChapterReading {
  readonly chapterId: string;
  readonly title: string;
  readonly state: ChapterState;
  readonly reason?: ReviewReason;
  readonly stepName?: string;
  /** false: bản đang xem chưa được QA chấm nên không có lỗi nào để bôi. */
  readonly reviewed: boolean;
  readonly prevChapterId: string | null;
  readonly nextChapterId: string | null;
  readonly segments: readonly ReadingSegment[];
  /** Lỗi QA trỏ tới câu không có trong chương. */
  readonly otherIssues: readonly ReadingIssue[];
  /** Còn bước đang chạy cho chương này. */
  readonly running: boolean;
  /** Đang chờ tới lượt: vẫn duyệt hoặc gửi ghi chú được. */
  readonly queued?: boolean;
  /** Bản đang xem; duyệt là duyệt đúng bản này. */
  readonly draftJobId: string | null;
  readonly notes: readonly ReviewNote[];
  readonly approval: Approval | null;
  /** Các bước cuối của bản đang xem; null khi bản đó chưa đạt. */
  readonly memory: readonly MemoryStep[] | null;
}
