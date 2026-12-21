import { ChangeDetectionStrategy, Component, DestroyRef, computed, inject, signal } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { ActivatedRoute, Router } from '@angular/router';
import { PermissionService } from '@core/auth/permission.service';
import { extractErrorMessage } from '@core/http/error-message';
import { I18nService } from '@core/i18n/i18n.service';
import type { TableConfig } from '@shared/ui/patterns/table/table-config.model';
import { NovelsApiService } from '../../api/novels-api.service';
import { NOVEL_TRANSLATE_ROUTES } from '../../novel-translate.constants';
import type { ChapterRow } from '../../models/novel.model';
import { TranslationPipelineStore } from '../../stores/translation-pipeline.store';

@Component({
  selector: 'nt-novel-detail-page',
  standalone: false,
  changeDetection: ChangeDetectionStrategy.OnPush,
  providers: [TranslationPipelineStore],
  templateUrl: './novel-detail.page.html',
})
export class NovelDetailPage {
  private readonly api = inject(NovelsApiService);
  private readonly destroyRef = inject(DestroyRef);
  private readonly route = inject(ActivatedRoute);
  private readonly router = inject(Router);
  private readonly i18n = inject(I18nService);
  protected readonly permissions = inject(PermissionService);
  protected readonly pipelineStore = inject(TranslationPipelineStore);

  protected readonly novelId = this.route.snapshot.paramMap.get('novelId') ?? '';
  protected readonly rows = signal<readonly ChapterRow[]>([]);
  protected readonly loading = signal(false);
  protected readonly error = signal<string | null>(null);
  protected readonly translatingChapterId = signal<string | null>(null);

  protected readonly canExecute = computed(() => this.permissions.has('NOVEL_TRANSLATE_EXECUTE'));

  protected readonly config: TableConfig<ChapterRow> = {
    rowKey: (row) => row.chapterId,
    columns: [
      { key: 'chapterId', header: 'novelTranslate.chapters.col.title', type: 'custom', customTemplateKey: 'chapter', mobilePriority: 1 },
      { key: 'segmentCount', header: 'novelTranslate.chapters.col.segmentCount', type: 'number', value: (r) => r.segmentCount, align: 'end' },
      { key: 'actions', header: 'novelTranslate.chapters.col.actions', type: 'custom', customTemplateKey: 'actions' },
    ],
  };

  constructor() {
    this.load();
  }

  protected onTranslate(row: ChapterRow): void {
    if (this.pipelineStore.isTriggering()) return;
    this.translatingChapterId.set(row.chapterId);
    this.pipelineStore.trigger(this.novelId, row.chapterId);
  }

  protected openGlossary(): void {
    void this.router.navigate([NOVEL_TRANSLATE_ROUTES.glossary(this.novelId)]);
  }

  private load(): void {
    this.loading.set(true);
    this.error.set(null);
    this.api
      .listChapters(this.novelId)
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe({
        next: (rows) => {
          this.rows.set(rows);
          this.loading.set(false);
        },
        error: (e: unknown) => {
          this.rows.set([]);
          this.error.set(extractErrorMessage(e) ?? this.i18n.t('novelTranslate.chapters.loadFailed'));
          this.loading.set(false);
        },
      });
  }
}
