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
  protected readonly stats = computed(() => {
    const cards = this.cards();
    const sum = (pick: (card: (typeof cards)[number]) => number) =>
      cards.reduce((total, card) => total + pick(card), 0);
    return [
      {
        label: 'novelTranslate.novels.stat.tracked',
        value: this.rows().filter((r) => r.sourceBookPath).length,
        tone: '',
      },
      { label: 'novelTranslate.novels.stat.done', value: sum((c) => c.progress.done), tone: 'ok' },
      {
        label: 'novelTranslate.novels.stat.review',
        value: sum((c) => c.progress.review),
        tone: 'warn',
      },
      {
        label: 'novelTranslate.novels.stat.chapters',
        value: sum((c) => c.novel.chapterCount),
        tone: '',
      },
    ];
  });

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
