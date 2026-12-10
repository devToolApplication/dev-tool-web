import { REVIEW_CHANGE, oneOf } from '../status';
import type { ReviewChange } from '../status';
import { REVIEW_SECTION_KEYS } from './review.model';
import type { Evidence, Review, ReviewItem, ReviewSectionKey } from './review.model';
import { dto, dtoList } from '../dto';

type Rec = Record<string, unknown>;

export function toEvidence(d: Rec): Evidence {
  return {
    type: String(d['type'] ?? ''),
    label: String(d['label'] ?? ''),
    count: typeof d['count'] === 'number' ? d['count'] : null,
    params: (d['params'] as Evidence['params'] | undefined) ?? {},
  };
}

export function toReviewItem(d: Rec): ReviewItem {
  return {
    id: String(d['id']),
    text: String(d['text'] ?? ''),
    evidence: ((d['evidence'] as Rec[] | undefined) ?? []).map(toEvidence),
    change: (oneOf(REVIEW_CHANGE, d['change']) ?? 'UNCHANGED') as ReviewChange,
    previousText: typeof d['previousText'] === 'string' ? d['previousText'] : null,
  };
}

export function toReview(d: Rec): Review {
  const sections = {} as Record<ReviewSectionKey, readonly ReviewItem[]>;
  for (const key of REVIEW_SECTION_KEYS) {
    sections[key] = dtoList(dto(d['sections'])[key]).map(toReviewItem);
  }
  return {
    id: String(d['id']),
    version: typeof d['version'] === 'number' ? d['version'] : 1,
    createdAt: typeof d['createdAt'] === 'string' ? d['createdAt'] : null,
    summary: String(d['summary'] ?? ''),
    sections,
    triggeredByThreadIds: (d['triggeredByThreadIds'] as string[] | undefined) ?? [],
  };
}
