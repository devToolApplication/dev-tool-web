import { DestroyRef, Injectable, computed, inject, signal } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import type { Observable } from 'rxjs';
import { WorkflowRunHistoryApiService } from '@core/integrations/workflow-run-history/workflow-run-history-api.service';
import type { WorkflowRunTimelineDto } from '@core/integrations/workflow-run-history/workflow-run-history.dto';

@Injectable()
export class RunTimelineStore {
  private readonly api = inject(WorkflowRunHistoryApiService);
  private readonly destroyRef = inject(DestroyRef);
  private readonly timelineState = signal<WorkflowRunTimelineDto | null>(null);
  private readonly loadingState = signal(false);
  private readonly errorState = signal<unknown | null>(null);

  readonly timeline = computed(() => this.timelineState());
  readonly loading = computed(() => this.loadingState());
  readonly error = computed(() => this.errorState());

  cancelRun(novelId: string, runId: string): Observable<void> {
    return this.api.cancelRun(novelId, runId);
  }

  load(runId: string): void {
    this.loadingState.set(true);
    this.errorState.set(null);
    this.timelineState.set(null);
    this.api
      .getTimeline(runId)
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe({
        next: (timeline) => {
          this.timelineState.set(timeline);
          this.loadingState.set(false);
        },
        error: (error: unknown) => {
          this.errorState.set(error);
          this.loadingState.set(false);
        },
      });
  }
}
