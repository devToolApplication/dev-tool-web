import type { EvidenceType, ReviewChange } from '../status';

export interface Evidence {
  readonly type: EvidenceType | string;
  readonly label: string;
  readonly count: number | null;
  readonly params: Readonly<Record<string, string | number>>;
}

export const REVIEW_SECTION_KEYS = ['strengths', 'weaknesses', 'lossCauses', 'suggestions'] as const;
export type ReviewSectionKey = (typeof REVIEW_SECTION_KEYS)[number];

export interface ReviewItem {
  readonly id: string;
  readonly text: string;
  readonly evidence: readonly Evidence[];
  readonly change: ReviewChange;
  readonly previousText: string | null;
}

export interface Review {
  readonly id: string;
  readonly version: number;
  readonly createdAt: string | null;
  readonly summary: string;
  readonly sections: Readonly<Record<ReviewSectionKey, readonly ReviewItem[]>>;
  readonly triggeredByThreadIds: readonly string[];
}
