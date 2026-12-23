export type BatchCount = 'WAITING' | 'RUNNING' | 'DONE' | 'NEEDS_LOOK' | 'CANCELLED';

export interface BatchRow {
  readonly batchId: string;
  readonly kind: string;
  readonly total: number;
  readonly counts: Record<BatchCount, number>;
  /** Chương đang chạy và bước của nó. */
  readonly running?: { readonly chapterId: string; readonly position: number; readonly step?: string };
  readonly needsLook: readonly { readonly chapterId: string; readonly position: number; readonly reason: string }[];
}

export const isBatchActive = (batch: BatchRow): boolean => batch.counts.WAITING + batch.counts.RUNNING > 0;
