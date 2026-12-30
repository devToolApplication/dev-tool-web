import { ChangeDetectionStrategy, Component, computed, inject, signal } from '@angular/core';
import { ActivatedRoute } from '@angular/router';
import { extractErrorMessage } from '@core/http/error-message';
import { formatDateTime } from '@shared/utils/date-time';
import { RunTimelineStore } from './run-timeline.store';
import {
  formatDuration,
  formatTimelineDuration,
  deriveWorkflowTimeline,
  toBpmnRunView,
  toWorkflowStepViews,
  workflowRunReasonKey,
  workflowRunStatusKey,
  workflowRunStatusVariant,
  workflowWaitReasonKey,
} from './run-timeline.vm';

@Component({
  selector: 'wf-run-timeline-page',
  standalone: false,
  changeDetection: ChangeDetectionStrategy.OnPush,
  providers: [RunTimelineStore],
  templateUrl: './run-timeline.page.html',
  styleUrl: './run-timeline.page.css',
})
export class RunTimelinePage {
  private readonly route = inject(ActivatedRoute);
  protected readonly store = inject(RunTimelineStore);
  protected readonly runId = this.route.snapshot.paramMap.get('runId') ?? '';
  protected readonly tab = signal<'timeline' | 'diagram'>('timeline');
  protected readonly steps = computed(() => toWorkflowStepViews(this.store.timeline()?.steps ?? []));
  protected readonly timelineView = computed(() => {
    const timeline = this.store.timeline();
    return timeline
      ? deriveWorkflowTimeline(
          timeline.steps,
          timeline.run.createdAt,
          timeline.run.finishedAt,
          Date.now(),
        )
      : null;
  });
  protected readonly diagramView = computed(() => toBpmnRunView(this.store.timeline()?.steps ?? []));
  protected readonly statusVariant = computed(() => {
    const run = this.store.timeline()?.run;
    return run ? workflowRunStatusVariant(run.status, run.waitingReason) : 'muted';
  });
  protected readonly errorMessage = computed(
    () => extractErrorMessage(this.store.error()) ?? 'workflow.runs.loadFailed',
  );
  protected readonly statusKey = computed(() => {
    const run = this.store.timeline()?.run;
    return run ? workflowRunStatusKey(run.status, run.waitingReason) : 'workflow.runs.status.UNKNOWN';
  });
  protected readonly reasonKey = computed(() => {
    const reason = this.store.timeline()?.run.reason;
    return reason ? workflowRunReasonKey(reason) : null;
  });
  protected readonly waitingReasonKey = computed(() => {
    const reason = this.store.timeline()?.run.waitingReason;
    return reason ? workflowWaitReasonKey(reason) : null;
  });
  protected readonly runDuration = computed(() => {
    const run = this.store.timeline()?.run;
    return run ? formatDuration(run.createdAt, run.finishedAt ?? new Date().toISOString()) : null;
  });
  protected readonly dateTime = formatDateTime;
  protected readonly timelineDuration = formatTimelineDuration;

  constructor() {
    if (this.runId) this.store.load(this.runId);
  }

  retry(): void {
    if (this.runId) this.store.load(this.runId);
  }

  setTab(value: string): void {
    if (value === 'timeline' || value === 'diagram') this.tab.set(value);
  }

}
