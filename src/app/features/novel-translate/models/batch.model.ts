import type { ChapterWaiting } from './novel.model';

export type BatchCount = 'WAITING' | 'RUNNING' | 'DONE' | 'NEEDS_LOOK' | 'CANCELLED';

export interface BatchRow {
  readonly batchId: string;
  readonly kind: string;
  readonly total: number;
  readonly counts: Record<BatchCount, number>;
  /** Chương đang chạy và bước của nó. */
  readonly running?: {
    readonly chapterId: string;
    readonly position: number;
    readonly step?: string;
    readonly stepName?: string;
    readonly waiting?: ChapterWaiting;
  };
  readonly needsLook: readonly { readonly chapterId: string; readonly position: number; readonly reason: string }[];
  /** Chỉ có ở loạt soát ngữ cảnh. */
  readonly review?: {
    readonly chapterIds: readonly string[];
    readonly positions: readonly number[];
    readonly part: number;
    readonly parts: number;
    /** Số đề xuất của truyện đang chờ duyệt. */
    readonly pending: number;
  };
}

/** "1–3, 5": các số liền nhau gộp thành khoảng. */
export function chapterRange(positions: readonly number[]): string {
  const sorted = [...new Set(positions)].sort((a, b) => a - b);
  const ranges: [number, number][] = [];
  for (const n of sorted) {
    const last = ranges.at(-1);
    if (last && n === last[1] + 1) last[1] = n;
    else ranges.push([n, n]);
  }
  return ranges.map(([from, to]) => (from === to ? `${from}` : `${from}–${to}`)).join(', ');
}

export const isBatchActive = (batch: BatchRow): boolean => batch.counts.WAITING + batch.counts.RUNNING > 0;
