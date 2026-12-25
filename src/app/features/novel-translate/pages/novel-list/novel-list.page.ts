import {
  ChangeDetectionStrategy,
  Component,
  DestroyRef,
  computed,
  inject,
  signal,
} from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { Router } from '@angular/router';
import { PermissionService } from '@core/auth/permission.service';
import { extractErrorMessage } from '@core/http/error-message';
import { I18nService } from '@core/i18n/i18n.service';
import { GenreApiService } from '../../api/genre-api.service';
import { languagePair, progressOf } from '../../models/novel-view';
import { NovelsApiService } from '../../api/novels-api.service';
import { NOVEL_TRANSLATE_ROUTES } from '../../novel-translate.constants';
import type { NovelRow } from '../../models/novel.model';

@Component({
  selector: 'nt-novel-list-page',
  standalone: false,
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './novel-list.page.html',
  styleUrl: './novel-list.page.css',
})
export class NovelListPage {
  private readonly api = inject(NovelsApiService);
  private readonly genreApi = inject(GenreApiService);
  private readonly destroyRef = inject(DestroyRef);
  private readonly router = inject(Router);
  protected readonly permissions = inject(PermissionService);
  private readonly i18n = inject(I18nService);

  protected readonly rows = signal<readonly NovelRow[]>([]);
  protected readonly loading = signal(false);
  protected readonly error = signal<string | null>(null);

  private readonly genreNames = signal<ReadonlyMap<string, string>>(new Map());
  protected readonly cards = computed(() =>
    this.rows().map((novel) => {
      const names = novel.genreIds
        .map((id) => this.genreNames().get(id))
        .filter((name): name is string => !!name);
      return {
        novel,
        progress: progressOf(novel.statusCounts),
        languages: languagePair(novel.sourceLanguage, novel.targetLanguage),
        genres: names.length ? names : [novel.category ?? novel.genre].filter(Boolean),
      };
    }),
  );
  protected readonly query = signal('');
  protected readonly onlyReview = signal(false);
  protected readonly needReview = computed(
    () => this.cards().filter((card) => card.progress.review).length,
  );
  protected readonly shown = computed(() => {
    const query = this.query().trim().toLocaleLowerCase('vi');
    return this.cards().filter(
      (card) =>
        (!this.onlyReview() || card.progress.review > 0) &&
        card.novel.title.toLocaleLowerCase('vi').includes(query),
    );
  });
  protected readonly views = computed(() => [
    { id: 'all', label: 'novelTranslate.common.all', count: this.cards().length },
    { id: 'review', label: 'novelTranslate.novels.onlyReview', count: this.needReview() },
  ]);
  protected readonly totals = computed(() =>
    this.cards().reduce(
      (sum, card) => ({
        done: sum.done + card.progress.done,
        chapters: sum.chapters + card.novel.chapterCount,
      }),
      { done: 0, chapters: 0 },
    ),
  );

  constructor() {
    this.load();
    this.genreApi
      .list()
      .pipe(takeUntilDestroyed())
      // Tên thể loại chỉ để trang trí: lỗi thì thẻ hiện thể loại của nguồn.
      .subscribe({
        next: (genres) => this.genreNames.set(new Map(genres.map((g) => [g.id, g.name]))),
        error: () => undefined,
      });
  }

  protected onRowClick(row: NovelRow): void {
    void this.router.navigate([NOVEL_TRANSLATE_ROUTES.novelDetail(row.id)]);
  }

  protected setReviewFilter(value: string): void {
    this.onlyReview.set(value === 'review');
  }

  protected openSourceSearch(): void {
    void this.router.navigate([NOVEL_TRANSLATE_ROUTES.sourceSearch]);
  }

  protected load(): void {
    this.loading.set(true);
    this.error.set(null);
    this.api
      .list()
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe({
        next: (rows) => {
          this.rows.set(rows);
          this.loading.set(false);
        },
        error: (e: unknown) => {
          this.rows.set([]);
          this.error.set(extractErrorMessage(e) ?? this.i18n.t('novelTranslate.novels.loadFailed'));
          this.loading.set(false);
        },
      });
  }
}
