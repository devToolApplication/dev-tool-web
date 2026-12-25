import { ChangeDetectionStrategy, Component, computed, inject, signal } from '@angular/core';
import { PermissionService } from '@core/auth/permission.service';
import type { FilterPanelField } from '@shared/ui/layout/filter-panel/filter-panel.component';
import type { SourceBookRow } from '../../models/source-book.model';
import { SourceSearchStore } from '../../stores/source-search.store';

/** Danh sách chọn có mục "Tất cả" đứng đầu. */
function toOptions(group: string, values: readonly string[]) {
  return [
    { value: 'all', label: 'novelTranslate.common.all' },
    ...values.map((value) => ({ value, label: `novelTranslate.sourceSearch.${group}.${value}` })),
  ];
}

@Component({
  selector: 'nt-source-search-page',
  standalone: false,
  changeDetection: ChangeDetectionStrategy.OnPush,
  providers: [SourceSearchStore],
  templateUrl: './source-search.page.html',
  styleUrl: './source-search.page.css',
})
export class SourceSearchPage {
  protected readonly store = inject(SourceSearchStore);
  private readonly permissions = inject(PermissionService);

  protected readonly canExecute = computed(() => this.permissions.has('NOVEL_TRANSLATE_EXECUTE'));
  protected readonly genres = [1, 2, 3, 4, 5, 6, 7, 8, 9];
  protected readonly searchTypes = [
    { value: 'title', label: 'novelTranslate.sourceSearch.filter.byTitle' },
    { value: 'author', label: 'novelTranslate.sourceSearch.filter.byAuthor' },
  ];
  protected readonly statuses = toOptions('status', ['ongoing', 'completed']);
  protected readonly sorts = toOptions('sort', [
    'lastUpdate',
    'authorUpdate',
    'masterUpdate',
    'wordCount',
  ]);
  protected readonly genreFilters = [
    { id: 'all', label: 'novelTranslate.common.all' },
    ...this.genres.map((id) => ({ id: String(id), label: `novelTranslate.sourceSearch.genre.${id}` })),
  ];

  protected readonly searchType = signal<'title' | 'author'>('title');
  protected readonly keyword = signal('');
  protected readonly genre = signal<number | null>(null);
  protected readonly status = signal<'ongoing' | 'completed' | null>(null);
  protected readonly sort = signal<string | null>(null);
  /** Thể loại, trạng thái, sắp xếp chỉ dùng khi duyệt, không dùng khi tìm theo từ khoá. */
  protected readonly searching = computed(() => !!this.keyword().trim());
  protected readonly opened = signal<SourceBookRow | null>(null);
  protected readonly filters = computed<FilterPanelField[]>(() => [
    { key: 'status', label: 'novelTranslate.sourceSearch.filter.status', type: 'select', options: this.statuses, disabled: this.searching() },
    { key: 'sort', label: 'novelTranslate.sourceSearch.filter.sort', type: 'select', options: this.sorts, disabled: this.searching() },
  ]);
  protected readonly filterValues = computed(() => ({ status: this.status() ?? 'all', sort: this.sort() ?? 'all' }));
  protected readonly initialFilterValues = { status: 'all', sort: 'all' };
  protected readonly genreValue = computed(() => this.genre() === null ? 'all' : String(this.genre()));

  constructor() {
    this.store.loadTracked();
    this.reload();
  }

  protected pickGenre(genre: number | null): void {
    if (this.searching()) return;
    this.genre.set(genre);
    this.reload();
  }

  protected onGenrePicked(value: string): void {
    this.pickGenre(value === 'all' ? null : Number(value));
  }

  protected onFilterChange(values: Record<string, unknown>): void {
    if (this.searching()) return;
    const status = String(values['status'] ?? 'all');
    const sort = String(values['sort'] ?? 'all');
    this.status.set(status === 'all' ? null : status as 'ongoing' | 'completed');
    this.sort.set(sort === 'all' ? null : sort);
    this.reload();
  }

  protected onFilterReset(): void {
    if (this.searching()) return;
    this.status.set(null);
    this.sort.set(null);
    this.reload();
  }

  protected isTracked(row: SourceBookRow): boolean {
    return this.store.tracked().has(row.bookPath);
  }

  protected onTrack(row: SourceBookRow): void {
    if (this.isTracked(row) || this.store.tracking()) return;
    this.store.track(row);
  }

  protected reload(): void {
    const keyword = this.keyword().trim();
    if (keyword) {
      this.store.search(this.searchType(), keyword);
    } else {
      this.store.browse({
        genre: this.genre() ?? undefined,
        status: this.status() ?? undefined,
        sort: this.sort() ?? undefined,
      });
    }
  }
}
