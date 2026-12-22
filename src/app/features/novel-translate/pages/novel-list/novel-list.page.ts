import { ChangeDetectionStrategy, Component, DestroyRef, inject, signal } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { Router } from '@angular/router';
import { PermissionService } from '@core/auth/permission.service';
import { extractErrorMessage } from '@core/http/error-message';
import { I18nService } from '@core/i18n/i18n.service';
import type { TableConfig } from '@shared/ui/patterns/table/table-config.model';
import { NovelsApiService } from '../../api/novels-api.service';
import { NOVEL_TRANSLATE_ROUTES } from '../../novel-translate.constants';
import type { NovelRow } from '../../models/novel.model';

@Component({
  selector: 'nt-novel-list-page',
  standalone: false,
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './novel-list.page.html',
})
export class NovelListPage {
  private readonly api = inject(NovelsApiService);
  private readonly destroyRef = inject(DestroyRef);
  private readonly router = inject(Router);
  protected readonly permissions = inject(PermissionService);
  private readonly i18n = inject(I18nService);

  protected readonly rows = signal<readonly NovelRow[]>([]);
  protected readonly loading = signal(false);
  protected readonly error = signal<string | null>(null);

  protected readonly config: TableConfig<NovelRow> = {
    rowKey: (row) => row.id,
    columns: [
      { key: 'title', header: 'novelTranslate.novels.col.title', type: 'text', value: (r) => r.title, mobilePriority: 1 },
      {
        key: 'languages',
        header: 'novelTranslate.novels.col.languages',
        type: 'text',
        value: (r) => `${r.sourceLanguage} → ${r.targetLanguage}`,
        mobilePriority: 2,
      },
      { key: 'genre', header: 'novelTranslate.novels.col.genre', type: 'text', value: (r) => r.genre, hideBelow: 'md' },
      { key: 'chapterCount', header: 'novelTranslate.novels.col.chapterCount', type: 'number', value: (r) => r.chapterCount, align: 'end' },
      {
        key: 'translated',
        header: 'novelTranslate.novels.col.translated',
        type: 'text',
        value: (r) => `${r.statusCounts.QA_PASSED + r.statusCounts.APPROVED}/${r.chapterCount}`,
        align: 'end',
        mobilePriority: 2,
      },
      {
        key: 'needsReview',
        header: 'novelTranslate.novels.col.needsReview',
        type: 'number',
        value: (r) => r.statusCounts.NEEDS_REVIEW,
        tone: (r) => (r.statusCounts.NEEDS_REVIEW > 0 ? 'warning' : null),
        align: 'end',
        mobilePriority: 2,
      },
      { key: 'rightsStatus', header: 'novelTranslate.novels.col.rightsStatus', type: 'text', value: (r) => r.rightsStatus, hideBelow: 'md' },
    ],
  };

  constructor() {
    this.load();
  }

  protected onRowClick(row: NovelRow): void {
    void this.router.navigate([NOVEL_TRANSLATE_ROUTES.novelDetail(row.id)]);
  }

  protected openSourceSearch(): void {
    void this.router.navigate([NOVEL_TRANSLATE_ROUTES.sourceSearch]);
  }

  private load(): void {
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
