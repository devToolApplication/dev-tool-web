import type { AppTabItem } from '@shared/ui/primitives/tabs/tabs.component';
import type { Progress } from '../../models/novel-view';
import type { ChapterFilter } from '../../models/novel.model';

/** Ô chọn của app-select-button không nhận null nên "Tất cả" là chuỗi rỗng. */
export type FilterValue = ChapterFilter | '';

export function formatWaitingTime(until: string | null, now = new Date()): string | null {
  if (!until) return null;

  const date = new Date(until);
  if (!Number.isFinite(date.getTime())) return null;

  const hours = String(date.getHours()).padStart(2, '0');
  const minutes = String(date.getMinutes()).padStart(2, '0');
  const time = `${hours}:${minutes}`;
  if (date.toDateString() === now.toDateString()) return time;

  // A quota can reopen days later; the clock alone would read as today.
  const day = String(date.getDate()).padStart(2, '0');
  const month = String(date.getMonth() + 1).padStart(2, '0');
  return `${time} ${day}/${month}`;
}

export function toChapterFilters(progress: Progress | null) {
  const option = (value: FilterValue, label: string, count: number | undefined) => ({
    value,
    label,
    count,
  });
  return [
    option('', 'novelTranslate.common.all', progress?.total),
    option('NEEDS_REVIEW', 'novelTranslate.chapters.state.NEEDS_REVIEW', progress?.review),
    option('TRANSLATING', 'novelTranslate.chapters.state.TRANSLATING', progress?.running),
    option('QA_PASSED,APPROVED', 'novelTranslate.chapters.done', progress?.done),
    option('NOT_TRANSLATED', 'novelTranslate.chapters.state.NOT_TRANSLATED', progress?.pending),
  ];
}

export function toDetailTabs(canRead: boolean, proposals = 0): AppTabItem[] {
  return [
    { label: 'novelTranslate.chapters.title', value: 'chapters' },
    ...(canRead
      ? [
          {
            label: 'novelTranslate.context.tab.proposals',
            value: 'proposals',
            ...(proposals && { count: proposals }),
          },
      ]
      : []),
    ...(canRead
      ? [
          { label: 'novelTranslate.context.tab.terms', value: 'terms' },
          { label: 'novelTranslate.context.tab.style', value: 'style' },
          { label: 'novelTranslate.context.tab.publish', value: 'publish' },
        ]
      : []),
  ];
}

export function toDetailTab(query: string | null, canRead: boolean): string {
  if (!canRead) return 'chapters';

  if (query === 'address' || query === 'rules') return 'style';
  if (query === 'genres' || query === 'audio') return 'publish';
  if (query === 'proposals' || query === 'terms' || query === 'style' || query === 'publish') {
    return query;
  }

  return 'chapters';
}
