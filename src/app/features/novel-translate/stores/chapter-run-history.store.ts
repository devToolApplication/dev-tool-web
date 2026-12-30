import { DestroyRef, Injectable, computed, inject, signal } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { EMPTY, Subject, catchError, finalize, switchMap, tap } from 'rxjs';
import { extractErrorMessage } from '@core/http/error-message';
import { WorkflowRunHistoryApiService } from '@core/integrations/workflow-run-history/workflow-run-history-api.service';
import type { WorkflowRunDto } from '@core/integrations/workflow-run-history/workflow-run-history.dto';

@Injectable()
export class ChapterRunHistoryStore {
  private readonly api = inject(WorkflowRunHistoryApiService);
  private readonly destroyRef = inject(DestroyRef);
  private readonly requests = new Subject<string | null>();
  private readonly runsState = signal<readonly WorkflowRunDto[]>([]);
  private readonly loadingState = signal(false);
  private readonly errorState = signal<unknown | null>(null);
  private currentBusinessKey: string | null = null;

  readonly runs = computed(() => this.runsState());
  readonly loading = computed(() => this.loadingState());
  readonly error = computed(() => {
    const error = this.errorState();
    return error ? extractErrorMessage(error) ?? 'novelTranslate.runHistory.loadFailed' : null;
  });

  constructor() {
    this.requests
      .pipe(
        switchMap((businessKey) => {
          this.currentBusinessKey = businessKey;
          if (!businessKey) {
            this.runsState.set([]);
            this.loadingState.set(false);
            this.errorState.set(null);
            return EMPTY;
          }
          this.runsState.set([]);
          this.errorState.set(null);
          this.loadingState.set(true);
          return this.api.listRuns(businessKey).pipe(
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
    this.requests.next(`${novelId}/${chapterId}`);
  }

  retry(): void {
    if (this.currentBusinessKey) this.requests.next(this.currentBusinessKey);
  }

  clear(): void {
    this.requests.next(null);
  }
}
