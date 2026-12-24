import type { AppTabItem } from '@shared/ui/primitives/tabs/tabs.component';
import type { Progress } from '../../models/novel-view';
import type { ChapterFilter } from '../../models/novel.model';

/** Ô chọn của app-select-button không nhận null nên "Tất cả" là chuỗi rỗng. */
export type FilterValue = ChapterFilter | '';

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
  const context = ['audio', 'terms', 'facts', 'genres', 'style', 'address', 'rules', 'publish'];
  return [
    { label: 'novelTranslate.chapters.title', value: 'chapters' },
    ...(canRead
      ? [{ label: 'novelTranslate.context.tab.proposals', value: 'proposals', ...(proposals && { count: proposals }) }]
      : []),
    ...(canRead
      ? context.map((value) => ({ label: `novelTranslate.context.tab.${value}`, value }))
      : []),
  ];
}
