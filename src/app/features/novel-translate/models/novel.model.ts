export const CHAPTER_STATES = [
  'NOT_TRANSLATED',
  'TRANSLATING',
  'NEEDS_REVIEW',
  'QA_PASSED',
  'APPROVED',
] as const;
export type ChapterState = (typeof CHAPTER_STATES)[number];
/** "Đã xong" gồm cả chương QA đạt lẫn đã duyệt. */
export type ChapterFilter = ChapterState | 'QA_PASSED,APPROVED';
export type StateCounts = Readonly<Record<ChapterState, number>>;

export interface NovelRow {
  readonly id: string;
  readonly title: string;
  readonly sourceLanguage: string;
  readonly targetLanguage: string;
  readonly genre: string;
  readonly chapterCount: number;
  readonly statusCounts: StateCounts;
  readonly rightsStatus: string;
  readonly sourceBookPath?: string;
  readonly genreIds: readonly string[];
  readonly coverUrl?: string;
  readonly author?: string;
  readonly category?: string;
}

export interface NovelInput {
  readonly title: string;
  readonly sourceLanguage: string;
  readonly targetLanguage: string;
  readonly genre: string;
}

export interface ChapterRow {
  readonly novelId: string;
  readonly chapterId: string;
  readonly title: string;
  readonly segmentCount: number;
}

export interface ChapterSegmentInput {
  readonly id: string;
  readonly text: string;
}

export interface ChapterInput {
  readonly title: string;
  readonly rawText?: string;
  readonly segments?: readonly ChapterSegmentInput[];
}

export type ReviewReason = 'QA_FAIL' | 'QA_BLOCKED' | 'TECHNICAL' | 'TIMEOUT' | 'NOT_CHECKED';

export type ChapterWaitingReason = 'MODEL_UNAVAILABLE' | 'AI_RETRY';

export interface ChapterWaiting {
  readonly stepName: string;
  readonly reason: ChapterWaitingReason;
  readonly until: string | null;
}

export interface ChapterStatusRow {
  readonly chapterId: string;
  readonly title: string;
  readonly position: number;
  readonly segmentCount: number;
  readonly state: ChapterState;
  readonly reason?: ReviewReason;
  /** Bước đang chạy khi `state` là TRANSLATING. */
  readonly step?: 'TRANSLATE' | 'QA' | 'EDIT';
  readonly stepName?: string;
  readonly waiting?: ChapterWaiting;
  readonly issueCount: number;
  readonly hasTranslation: boolean;
  /** Số bước ghi nhớ đã xong của chương đã đạt. */
  readonly memoryDone?: number;
  readonly memoryTotal?: number;
  /** Đang chờ tới lượt trong hàng đợi. */
  readonly queued?: boolean;
}
