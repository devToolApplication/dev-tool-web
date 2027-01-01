import {
  ChangeDetectionStrategy,
  Component,
  DestroyRef,
  computed,
  inject,
  signal,
} from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { ActivatedRoute } from '@angular/router';
import { PermissionService } from '@core/auth/permission.service';
import { I18nService } from '@core/i18n/i18n.service';
import { extractErrorMessage } from '@core/http/error-message';
import { ToastService } from '@core/notifications/toast.service';
import { ConfirmDialogService } from '@shared/ui/overlay/confirm-dialog/confirm-dialog.service';
import { formatDateTime } from '@shared/utils/date-time';
import { RunTimelineStore } from './run-timeline.store';
import { formatTokenCount, summarizeTokenUsage } from '../../models/token-usage';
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

interface AiResultSelection {
  readonly taskId: string;
  readonly title: string;
  readonly block: string | null;
}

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
  private readonly destroyRef = inject(DestroyRef);
  private readonly permissions = inject(PermissionService);
  private readonly i18n = inject(I18nService);
  private readonly confirm = inject(ConfirmDialogService);
  private readonly toast = inject(ToastService);
  protected readonly store = inject(RunTimelineStore);
  protected readonly canExecute = computed(() => this.permissions.has('NOVEL_TRANSLATE_EXECUTE'));
  protected readonly runId = this.route.snapshot.paramMap.get('runId') ?? '';
  protected readonly cancelling = signal(false);
  protected readonly aiResult = signal<AiResultSelection | null>(null);
  protected readonly tab = signal<'timeline' | 'diagram'>('timeline');
  protected readonly steps = computed(() =>
    toWorkflowStepViews(this.store.timeline()?.steps ?? []),
  );
  protected readonly tokenSummary = computed(() => {
    const calls = this.steps().flatMap((step) => step.aiCalls ?? []);
    const summary = summarizeTokenUsage(calls.map((call) => call.usage));
    if (!summary) return null;
    const language = this.i18n.language();
    return {
      total: formatTokenCount(summary.totalTokens, language),
      input: formatTokenCount(summary.inputTokens, language),
      output: formatTokenCount(summary.outputTokens, language),
      cachedInput: formatTokenCount(summary.cachedInputTokens, language),
    };
  });
  protected readonly aiCallCount = computed(() =>
    this.steps().reduce((count, step) => count + (step.aiCalls?.length ?? 0), 0),
  );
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
  protected readonly diagramView = computed(() =>
    toBpmnRunView(this.store.timeline()?.steps ?? []),
  );
  protected readonly statusVariant = computed(() => {
    const run = this.store.timeline()?.run;
    return run ? workflowRunStatusVariant(run.status, run.waitingReason) : 'muted';
  });
  protected readonly errorMessage = computed(
    () => extractErrorMessage(this.store.error()) ?? 'workflow.runs.loadFailed',
  );
  protected readonly taskErrorMessage = computed(
    () => extractErrorMessage(this.store.taskError()) ?? 'workflow.runs.aiResult.loadFailed',
  );
  protected readonly statusKey = computed(() => {
    const run = this.store.timeline()?.run;
    return run
      ? workflowRunStatusKey(run.status, run.waitingReason)
      : 'workflow.runs.status.UNKNOWN';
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
  protected readonly canCancel = computed(() => {
    const run = this.store.timeline()?.run;
    return (
      this.canExecute() &&
      run?.status === 'RUNNING' &&
      run.flowKey.startsWith('translation.') &&
      !!run.businessKey.split('/')[0]
    );
  });

  constructor() {
    if (this.runId) this.store.load(this.runId);
  }

  retry(): void {
    if (this.runId) this.store.load(this.runId);
  }

  async cancelRun(): Promise<void> {
    const run = this.store.timeline()?.run;
    if (!this.canCancel() || !run || this.cancelling()) return;

    const confirmed = await this.confirm.confirm({
      title: 'novelTranslate.runHistory.cancelTitle',
      message: 'novelTranslate.runHistory.cancelBody',
      confirmText: 'novelTranslate.runHistory.cancel',
      variant: 'danger',
    });
    if (!confirmed) return;

    const novelId = run.businessKey.split('/')[0];
    if (!novelId) return;

    this.cancelling.set(true);
    this.store
      .cancelRun(novelId, run.runId)
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe({
        next: () => {
          this.cancelling.set(false);
          this.toast.info('novelTranslate.runHistory.cancelSent');
          this.store.load(this.runId);
        },
        error: (error: unknown) => {
          this.cancelling.set(false);
          this.toast.error(extractErrorMessage(error) ?? 'novelTranslate.runHistory.cancelFailed');
        },
      });
  }

  openAiResult(selection: AiResultSelection): void {
    this.aiResult.set(selection);
    this.store.loadTask(this.runId, selection.taskId);
  }

  closeAiResult(): void {
    this.aiResult.set(null);
    this.store.clearTask();
  }

  retryAiResult(): void {
    const selection = this.aiResult();
    if (selection) this.store.loadTask(this.runId, selection.taskId);
  }

  setTab(value: string): void {
    if (value === 'timeline' || value === 'diagram') this.tab.set(value);
  }
}
