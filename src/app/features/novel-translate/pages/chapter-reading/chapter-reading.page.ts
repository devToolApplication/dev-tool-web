import { ChangeDetectionStrategy, Component, inject, signal } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { ActivatedRoute, Router } from '@angular/router';
import { catchError, map, of, switchMap, tap } from 'rxjs';
import { extractErrorMessage } from '@core/http/error-message';
import { I18nService } from '@core/i18n/i18n.service';
import { ReadingApiService } from '../../api/reading-api.service';
import type { ChapterReading, ReadingIssue } from '../../models/reading.model';
import { NOVEL_TRANSLATE_ROUTES } from '../../novel-translate.constants';

@Component({
  selector: 'nt-chapter-reading-page',
  standalone: false,
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './chapter-reading.page.html',
  styleUrl: './chapter-reading.page.css',
})
export class ChapterReadingPage {
  private readonly api = inject(ReadingApiService);
  private readonly router = inject(Router);
  private readonly i18n = inject(I18nService);
  private novelId = '';

  protected readonly reading = signal<ChapterReading | null>(null);
  protected readonly loading = signal(true);
  protected readonly error = signal<string | null>(null);
  protected readonly showSource = signal(false);

  constructor() {
    inject(ActivatedRoute)
      .paramMap.pipe(
        tap(() => {
          this.reading.set(null);
          this.error.set(null);
          this.loading.set(true);
        }),
        switchMap((params) => {
          this.novelId = params.get('novelId') ?? '';
          return this.api.get(this.novelId, params.get('chapterId') ?? '').pipe(
            map((reading) => ({ reading, error: null })),
            catchError((e: unknown) => of({ reading: null, error: extractErrorMessage(e) ?? this.i18n.t('novelTranslate.reading.loadFailed') })),
          );
        }),
        takeUntilDestroyed(),
      )
      .subscribe(({ reading, error }) => {
        this.reading.set(reading);
        this.error.set(error);
        this.loading.set(false);
      });
  }

  protected hasTranslation(reading: ChapterReading): boolean {
    return reading.segments.some((segment) => segment.translated !== null);
  }

  protected explain(issues: readonly ReadingIssue[]): string {
    return issues.map((issue) => `${issue.severity}: ${issue.note}`).join('\n');
  }

  protected toggleSource(): void {
    this.showSource.update((shown) => !shown);
  }

  protected open(chapterId: string): void {
    void this.router.navigate([NOVEL_TRANSLATE_ROUTES.reading(this.novelId, chapterId)]);
  }

  protected back(): void {
    void this.router.navigate([NOVEL_TRANSLATE_ROUTES.novelDetail(this.novelId)]);
  }
}
