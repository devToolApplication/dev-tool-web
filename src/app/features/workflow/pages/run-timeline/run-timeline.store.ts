import { DestroyRef, Injectable, computed, inject, signal } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { HttpErrorResponse } from '@angular/common/http';
import type { Observable } from 'rxjs';
import { WorkflowRunHistoryApiService } from '@core/integrations/workflow-run-history/workflow-run-history-api.service';
import { ApiEnvelopeError } from '@core/http/error-message';
import type {
  WorkflowRunTimelineDto,
  WorkflowTaskDto,
} from '@core/integrations/workflow-run-history/workflow-run-history.dto';

@Injectable()
export class RunTimelineStore {
  private readonly api = inject(WorkflowRunHistoryApiService);
  private readonly destroyRef = inject(DestroyRef);
  private readonly timelineState = signal<WorkflowRunTimelineDto | null>(null);
  private readonly loadingState = signal(false);
  private readonly errorState = signal<unknown | null>(null);
  private readonly taskState = signal<WorkflowTaskDto | null>(null);
  private readonly taskLoadingState = signal(false);
  private readonly taskErrorState = signal<unknown | null>(null);
  private readonly taskExpiredState = signal(false);
  private taskRequestVersion = 0;

  readonly timeline = computed(() => this.timelineState());
  readonly loading = computed(() => this.loadingState());
  readonly error = computed(() => this.errorState());
  readonly task = computed(() => this.taskState());
  readonly taskLoading = computed(() => this.taskLoadingState());
  readonly taskError = computed(() => this.taskErrorState());
  readonly taskExpired = computed(() => this.taskExpiredState());

  cancelRun(novelId: string, runId: string): Observable<void> {
    return this.api.cancelRun(novelId, runId);
  }

  loadTask(runId: string, taskId: string): void {
    const requestVersion = ++this.taskRequestVersion;
    this.taskState.set(null);
    this.taskLoadingState.set(true);
    this.taskErrorState.set(null);
    this.taskExpiredState.set(false);
    this.api
      .getTask(runId, taskId)
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe({
        next: (task) => {
          if (requestVersion !== this.taskRequestVersion) return;
          this.taskState.set(task);
          this.taskLoadingState.set(false);
        },
        error: (error: unknown) => {
          if (requestVersion !== this.taskRequestVersion) return;
          this.taskExpiredState.set(isNotFound(error));
          this.taskErrorState.set(isNotFound(error) ? null : error);
          this.taskLoadingState.set(false);
        },
      });
  }

  clearTask(): void {
    this.taskRequestVersion += 1;
    this.taskState.set(null);
    this.taskLoadingState.set(false);
    this.taskErrorState.set(null);
    this.taskExpiredState.set(false);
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

function isNotFound(error: unknown): boolean {
  return (
    (error instanceof ApiEnvelopeError && error.status === 404) ||
    (error instanceof HttpErrorResponse && error.status === 404)
  );
}
