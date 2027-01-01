import { ChangeDetectionStrategy, Component, computed, input, output } from '@angular/core';
import type { WorkflowRunDto } from '@core/integrations/workflow-run-history/workflow-run-history.dto';
import type { ChapterRun } from '../../../../models/chapter-run.model';
import { toWorkflowRunHistoryViews } from './run-history.vm';

@Component({
  selector: 'nt-run-history',
  standalone: false,
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './run-history.component.html',
  styleUrl: './run-history.component.css',
})
export class RunHistoryComponent {
  readonly open = input(false);
  readonly chapterTitle = input('');
  readonly runs = input<readonly ChapterRun[]>([]);
  readonly canExecute = input(false);
  readonly loading = input(false);
  readonly error = input<string | null>(null);

  readonly openChange = output<boolean>();
  readonly retry = output<void>();
  readonly cancelRun = output<WorkflowRunDto>();
  readonly viewTimeline = output<WorkflowRunDto>();

  protected readonly views = computed(() => toWorkflowRunHistoryViews(this.runs()));
}
