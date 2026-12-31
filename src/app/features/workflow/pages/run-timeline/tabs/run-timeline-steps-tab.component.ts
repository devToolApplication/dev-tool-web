import { ChangeDetectionStrategy, Component, computed, input, output, signal } from '@angular/core';
import { formatDateTime } from '@shared/utils/date-time';
import {
  deriveWorkflowTimeline,
  filterWorkflowTimelineRows,
  type WorkflowStepView,
  type WorkflowTimelineProjection,
  type WorkflowTimelineRow,
} from '../run-timeline.vm';

@Component({
  selector: 'wf-run-timeline-steps-tab',
  standalone: false,
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './run-timeline-steps-tab.component.html',
  styleUrl: './run-timeline-steps-tab.component.css',
})
export class RunTimelineStepsTabComponent {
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
