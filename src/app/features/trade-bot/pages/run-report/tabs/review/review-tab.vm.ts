import type { Review, ReviewItem, ReviewSectionKey } from '../../../../models/review/review.model';
import { REVIEW_SECTION_KEYS } from '../../../../models/review/review.model';
import { formatRelativeTime } from '@shared/utils/date-time';

export interface ReviewSectionVm {
  readonly key: ReviewSectionKey;
  readonly titleKey: string;
  readonly items: readonly ReviewItem[];
}

export interface ReviewChangeCounts {
  readonly added: number;
  readonly edited: number;
  readonly unchanged: number;
}

export function toReviewSectionsVm(review: Review): ReviewSectionVm[] {
  return REVIEW_SECTION_KEYS.map((key) => ({ key, titleKey: `tradeBot.review.section.${key}`, items: review.sections[key] ?? [] }));
}

export function flattenItems(review: Review | null): ReviewItem[] {
  return review ? toReviewSectionsVm(review).flatMap((s) => [...s.items]) : [];
}

export function countChanges(review: Review): ReviewChangeCounts {
  const items = flattenItems(review);
  return {
    added: items.filter((i) => i.change === 'NEW').length,
    edited: items.filter((i) => i.change === 'EDITED').length,
    unchanged: items.filter((i) => i.change === 'UNCHANGED').length,
  };
}

/** "Bản 2 · 1 giờ trước · so với bản 1". Bản đầu không có vế "so với". */
export function versionOptionLabel(review: Review, previous: Review | null, texts: { version: string; versus: string }, now = new Date()): string {
  const parts = [`${texts.version} ${review.version}`, formatRelativeTime(review.createdAt, now)];
  if (previous) parts.push(`${texts.versus} ${texts.version.toLowerCase()} ${previous.version}`);
  return parts.join(' · ');
}
