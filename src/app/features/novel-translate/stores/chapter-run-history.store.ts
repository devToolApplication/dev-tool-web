import { DestroyRef, Injectable, computed, inject, signal } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { EMPTY, Subject, catchError, finalize, forkJoin, map, of, switchMap, tap } from 'rxjs';
import { TranslationPipelineApiService } from '../api/translation-pipeline-api.service';
import { extractErrorMessage } from '@core/http/error-message';
import { WorkflowRunHistoryApiService } from '@core/integrations/workflow-run-history/workflow-run-history-api.service';
import type { ChapterRunDto } from '@core/integrations/workflow-run-history/workflow-run-history.dto';

@Injectable()
export class ChapterRunHistoryStore {
  private readonly api = inject(WorkflowRunHistoryApiService);
  private readonly pipelines = inject(TranslationPipelineApiService);
  private readonly destroyRef = inject(DestroyRef);
  private readonly requests = new Subject<{ novelId: string; chapterId: string } | null>();
  private readonly runsState = signal<readonly ChapterRunDto[]>([]);
  private readonly loadingState = signal(false);
  private readonly errorState = signal<unknown | null>(null);
  private current: { novelId: string; chapterId: string } | null = null;

  readonly runs = computed(() => this.runsState());
  readonly loading = computed(() => this.loadingState());
  readonly error = computed(() => {
    const error = this.errorState();
    return error ? extractErrorMessage(error) ?? 'novelTranslate.runHistory.loadFailed' : null;
  });

  constructor() {
    this.requests
      .pipe(
        switchMap((chapter) => {
          this.current = chapter;
          if (!chapter) {
            this.runsState.set([]);
            this.loadingState.set(false);
            this.errorState.set(null);
            return EMPTY;
          }
          this.runsState.set([]);
          this.errorState.set(null);
          this.loadingState.set(true);
          // Without the kinds the history still shows, named by flow key.
          return forkJoin({
            runs: this.api.listRuns(`${chapter.novelId}/${chapter.chapterId}`),
            kinds: this.pipelines
              .runKinds(chapter.novelId, chapter.chapterId)
              .pipe(catchError(() => of([]))),
          }).pipe(
            map(({ runs, kinds }) => {
              const byRun = new Map(kinds.map((item) => [item.runId, item.kind]));
              return runs.map((run) => {
                const kind = byRun.get(run.runId);
                return kind ? { ...run, kind } : run;
              });
            }),
            tap((runs) => this.runsState.set(runs)),
            catchError((error: unknown) => {
              this.errorState.set(error);
              return EMPTY;
            }),
            finalize(() => this.loadingState.set(false)),
          );
        }),
        takeUntilDestroyed(this.destroyRef),
      )
      .subscribe();
  }

  load(novelId: string, chapterId: string): void {
    this.requests.next({ novelId, chapterId });
  }

  retry(): void {
    if (this.current) this.requests.next(this.current);
  }

  clear(): void {
    this.requests.next(null);
  }
}
