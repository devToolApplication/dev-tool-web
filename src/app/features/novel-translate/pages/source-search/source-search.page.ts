import { ChangeDetectionStrategy, Component, computed, inject, signal } from '@angular/core';
import { PermissionService } from '@core/auth/permission.service';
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

  protected readonly searchType = signal<'title' | 'author'>('title');
  protected readonly keyword = signal('');
  protected readonly genre = signal<number | null>(null);
  protected readonly status = signal<'ongoing' | 'completed' | null>(null);
  protected readonly sort = signal<string | null>(null);
  /** Thể loại, trạng thái, sắp xếp chỉ dùng khi duyệt, không dùng khi tìm theo từ khoá. */
  protected readonly searching = computed(() => !!this.keyword().trim());
  protected readonly opened = signal<SourceBookRow | null>(null);
  /** Trên điện thoại, trạng thái và sắp xếp nằm sau nút Lọc. */
  protected readonly filtersOpen = signal(false);

  constructor() {
    this.store.loadTracked();
    this.reload();
  }

  protected pickGenre(genre: number | null): void {
    this.genre.set(genre);
    this.reload();
  }

  protected pickStatus(value: string): void {
    this.status.set((value === 'all' ? null : value) as 'ongoing' | 'completed' | null);
    this.reload();
  }

  protected pickSort(value: string): void {
    this.sort.set(value === 'all' ? null : value);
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
