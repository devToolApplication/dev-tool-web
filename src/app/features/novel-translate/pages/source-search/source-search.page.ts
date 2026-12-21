import { ChangeDetectionStrategy, Component, computed, inject, signal } from '@angular/core';
import { PermissionService } from '@core/auth/permission.service';
import { I18nService } from '@core/i18n/i18n.service';
import type { FilterPanelField } from '@shared/ui/layout/filter-panel/filter-panel.component';
import type { TableConfig } from '@shared/ui/patterns/table/table-config.model';
import type { SourceBookRow } from '../../models/source-book.model';
import { SourceSearchStore } from '../../stores/source-search.store';

const GENRE_OPTIONS = [1, 2, 3, 4, 5, 6, 7, 8, 9].map((id) => ({ label: `novelTranslate.sourceSearch.genre.${id}`, value: id }));
const SORT_OPTIONS = [
  { label: 'novelTranslate.sourceSearch.sort.lastUpdate', value: 'lastUpdate' },
  { label: 'novelTranslate.sourceSearch.sort.authorUpdate', value: 'authorUpdate' },
  { label: 'novelTranslate.sourceSearch.sort.masterUpdate', value: 'masterUpdate' },
  { label: 'novelTranslate.sourceSearch.sort.wordCount', value: 'wordCount' },
];

@Component({
  selector: 'nt-source-search-page',
  standalone: false,
  changeDetection: ChangeDetectionStrategy.OnPush,
  providers: [SourceSearchStore],
  templateUrl: './source-search.page.html',
})
export class SourceSearchPage {
  protected readonly store = inject(SourceSearchStore);
  private readonly permissions = inject(PermissionService);
  private readonly i18n = inject(I18nService);

  protected readonly canExecute = computed(() => this.permissions.has('NOVEL_TRANSLATE_EXECUTE'));

  protected readonly filters: FilterPanelField[] = [
    {
      key: 'searchType',
      label: 'novelTranslate.sourceSearch.filter.searchType',
      type: 'select',
      options: [
        { label: 'novelTranslate.sourceSearch.filter.byTitle', value: 'title' },
        { label: 'novelTranslate.sourceSearch.filter.byAuthor', value: 'author' },
      ],
    },
    { key: 'keyword', label: 'novelTranslate.sourceSearch.filter.keyword', type: 'text' },
    {
      key: 'genre',
      label: 'novelTranslate.sourceSearch.filter.genre',
      type: 'select',
      placeholder: 'novelTranslate.common.all',
      options: [{ label: 'novelTranslate.common.all', value: null }, ...GENRE_OPTIONS],
    },
    {
      key: 'status',
      label: 'novelTranslate.sourceSearch.filter.status',
      type: 'select',
      placeholder: 'novelTranslate.common.all',
      options: [
        { label: 'novelTranslate.common.all', value: null },
        { label: 'novelTranslate.sourceSearch.status.ongoing', value: 'ongoing' },
        { label: 'novelTranslate.sourceSearch.status.completed', value: 'completed' },
      ],
    },
    {
      key: 'sort',
      label: 'novelTranslate.sourceSearch.filter.sort',
      type: 'select',
      placeholder: 'novelTranslate.common.all',
      options: [{ label: 'novelTranslate.common.all', value: null }, ...SORT_OPTIONS],
    },
  ];

  protected readonly searchType = signal<'title' | 'author'>('title');
  protected readonly keyword = signal('');
  protected readonly genre = signal<number | null>(null);
  protected readonly status = signal<'ongoing' | 'completed' | null>(null);
  protected readonly sort = signal<string | null>(null);

  protected readonly initialFilterValues = { searchType: 'title', keyword: '', genre: null, status: null, sort: null };
  protected readonly filterValues = computed(() => ({
    searchType: this.searchType(),
    keyword: this.keyword(),
    genre: this.genre(),
    status: this.status(),
    sort: this.sort(),
  }));

  protected readonly config: TableConfig<SourceBookRow> = {
    rowKey: (row) => row.bookPath,
    columns: [
      { key: 'originalTitle', header: 'novelTranslate.sourceSearch.col.originalTitle', type: 'text', value: (r) => r.originalTitle, mobilePriority: 1 },
      { key: 'translatedTitle', header: 'novelTranslate.sourceSearch.col.translatedTitle', type: 'text', value: (r) => r.translatedTitle, mobilePriority: 2 },
      { key: 'author', header: 'novelTranslate.sourceSearch.col.author', type: 'text', value: (r) => r.author, hideBelow: 'md' },
      { key: 'latestChapterTitle', header: 'novelTranslate.sourceSearch.col.latestChapterTitle', type: 'text', value: (r) => r.latestChapterTitle, hideBelow: 'lg' },
      { key: 'wordCount', header: 'novelTranslate.sourceSearch.col.wordCount', type: 'text', value: (r) => r.wordCount, hideBelow: 'lg', align: 'end' },
      { key: 'updatedAt', header: 'novelTranslate.sourceSearch.col.updatedAt', type: 'text', value: (r) => r.updatedAt, hideBelow: 'md' },
      { key: 'status', header: 'novelTranslate.sourceSearch.col.status', type: 'custom', customTemplateKey: 'status' },
      { key: 'actions', header: 'novelTranslate.sourceSearch.col.actions', type: 'custom', customTemplateKey: 'actions' },
    ],
  };

  constructor() {
    this.store.loadTracked();
    this.reload();
  }

  protected onFilter(values: Record<string, unknown>): void {
    this.searchType.set((values['searchType'] as 'title' | 'author') ?? 'title');
    this.keyword.set(((values['keyword'] as string) ?? '').trim());
    this.genre.set((values['genre'] as number | null) ?? null);
    this.status.set((values['status'] as 'ongoing' | 'completed' | null) ?? null);
    this.sort.set((values['sort'] as string | null) ?? null);
    this.reload();
  }

  protected isTracked(row: SourceBookRow): boolean {
    return this.store.tracked().has(row.bookPath);
  }

  protected trackLabel(row: SourceBookRow): string {
    return this.isTracked(row) ? this.i18n.t('novelTranslate.sourceSearch.tracked') : this.i18n.t('novelTranslate.sourceSearch.track');
  }

  protected onTrack(row: SourceBookRow): void {
    if (this.isTracked(row) || this.store.tracking()) return;
    this.store.track(row);
  }

  protected reload(): void {
    const keyword = this.keyword();
    if (keyword) {
      this.store.search(this.searchType(), keyword);
    } else {
      this.store.browse({ genre: this.genre() ?? undefined, status: this.status() ?? undefined, sort: this.sort() ?? undefined });
    }
  }
}
