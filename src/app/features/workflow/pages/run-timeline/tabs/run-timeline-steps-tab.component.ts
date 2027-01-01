import {
  ChangeDetectionStrategy,
  Component,
  computed,
  inject,
  input,
  output,
  signal,
} from '@angular/core';
import { I18nService } from '@core/i18n/i18n.service';
import { formatDateTime } from '@shared/utils/date-time';
import { formatTokenCount, readTokenUsage, summarizeTokenUsage } from '../../../models/token-usage';
import {
  WORKFLOW_AI_CALL_TABLE_CONFIG,
  deriveWorkflowTimeline,
  filterWorkflowTimelineRows,
  type WorkflowAiCallTableRow,
  type WorkflowStepView,
  type WorkflowTimelineProjection,
  type WorkflowTimelineRow,
} from '../run-timeline.vm';

interface WorkflowTimelineDisplayRow extends WorkflowTimelineRow {
  readonly tokenState: 'none' | 'unavailable' | 'running' | 'available';
  readonly tokenTotal: string | null;
  readonly tokenBreakdown: string | null;
  readonly aiCallRows: readonly WorkflowAiCallTableRow[];
}

@Component({
  selector: 'wf-run-timeline-steps-tab',
  standalone: false,
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './run-timeline-steps-tab.component.html',
  styleUrl: './run-timeline-steps-tab.component.css',
})
export class RunTimelineStepsTabComponent {
  private readonly i18n = inject(I18nService);
  readonly steps = input.required<readonly WorkflowStepView[]>();
  readonly projection = input<WorkflowTimelineProjection | null>(null);
  readonly aiResultSelected = output<{ taskId: string; title: string; block: string | null }>();
  protected readonly expandedSteps = signal<ReadonlySet<number>>(new Set());
  protected readonly onlyErrorsAndWaits = signal(false);
  protected readonly dateTime = formatDateTime;
  protected readonly rows = computed(() =>
    filterWorkflowTimelineRows(
      this.projection()?.rows ?? this.derivedRows(),
      this.onlyErrorsAndWaits(),
    ),
  );
  protected readonly axisTicks = computed(() => this.projection()?.axisTicks ?? []);
  protected readonly aiCallTableConfig = WORKFLOW_AI_CALL_TABLE_CONFIG;
  protected readonly displayRows = computed<readonly WorkflowTimelineDisplayRow[]>(() => {
    const language = this.i18n.language();
    return this.rows().map((row) => {
      const usage = summarizeTokenUsage(row.aiCalls.map((call) => call.usage));
      const isRunning = row.aiCalls.some((call) =>
        ['PENDING', 'QUEUED', 'RUNNING', 'STARTED'].includes(call.status),
      );
      const tokenState =
        row.kind !== 'step'
          ? 'none'
          : row.aiCalls.length === 0
            ? 'none'
            : isRunning
              ? 'running'
              : usage
                ? 'available'
                : 'unavailable';
      const aiCallRows = row.aiCalls.map((call) => {
        const callUsage = readTokenUsage(call.usage);
        const statusKey =
          call.status === 'FAILED'
            ? 'workflow.runs.token.callFailed'
            : call.status === 'COMPLETED'
              ? 'workflow.runs.token.callCompleted'
              : null;
        return {
          taskId: call.taskId,
          attempt: `${this.i18n.t('workflow.runs.token.attempt')} ${call.attempt}${statusKey ? ` · ${this.i18n.t(statusKey)}` : ''}`,
          model: call.model ?? '—',
          inputTokens: callUsage ? formatTokenCount(callUsage.inputTokens, language) : '—',
          cachedInputTokens: callUsage
            ? formatTokenCount(callUsage.cachedInputTokens, language)
            : '—',
          outputTokens: callUsage ? formatTokenCount(callUsage.outputTokens, language) : '—',
          totalTokens: callUsage
            ? formatTokenCount(callUsage.inputTokens + callUsage.outputTokens, language)
            : '—',
        };
      });
      return {
        ...row,
        tokenState,
        tokenTotal: usage ? formatTokenCount(usage.totalTokens, language) : null,
        tokenBreakdown: usage
          ? `${this.i18n.t('workflow.runs.token.inputShort')} ${formatTokenCount(usage.inputTokens, language)} · ${this.i18n.t('workflow.runs.token.outputShort')} ${formatTokenCount(usage.outputTokens, language)}`
          : null,
        aiCallRows,
      };
    });
  });

  private derivedRows(): readonly WorkflowTimelineRow[] {
    const steps = this.steps();
    const start = steps.find((step) => step.startedAt)?.startedAt ?? new Date().toISOString();
    const end =
      steps
        .flatMap((step) => [step.endedAt, ...step.notes.map((note) => note.at)])
        .filter((value): value is string => !!value)
        .sort()
        .at(-1) ?? null;
    return deriveWorkflowTimeline(steps, start, end, Date.now()).rows;
  }

  toggleStep(index: number): void {
    this.expandedSteps.update((expanded) => {
      const next = new Set(expanded);
      if (next.has(index)) next.delete(index);
      else next.add(index);
      return next;
    });
  }

  toggleOnlyErrorsAndWaits(value: boolean | null): void {
    this.onlyErrorsAndWaits.set(value === true);
  }

  openAiResult(row: WorkflowTimelineRow, taskId: string): void {
    this.aiResultSelected.emit({ taskId, title: row.name, block: row.block });
  }
}
