import { formatDateTime } from '@shared/utils/date-time';
import type { WorkflowRunDto } from '@core/integrations/workflow-run-history/workflow-run-history.dto';
import {
  workflowRunReasonKey,
  workflowRunStatusKey,
  workflowRunStatusVariant,
  workflowWaitReasonKey,
} from '@core/integrations/workflow-run-history/workflow-run-history.vm';
import type { BadgeVariant } from '@shared/ui/data-display/badge/badge.component';
import type { ChapterRun } from '../../../../models/chapter-run.model';

export interface WorkflowRunHistoryView extends ChapterRun {
  readonly titleLabel: string;
  readonly dateLabel: string;
  readonly durationLabel: string;
  readonly statusLabel: string;
  readonly statusVariant: BadgeVariant;
  readonly reasonLabel: string | null;
  readonly waitingReasonLabel: string | null;
}

export function toWorkflowRunHistoryViews(runs: readonly ChapterRun[]): readonly WorkflowRunHistoryView[] {
  return runs.map((run) => ({
    ...run,
    titleLabel: run.kind ? `novelTranslate.runHistory.kind.${run.kind}` : run.flowKey,
    dateLabel: formatDateTime(run.createdAt),
    durationLabel: durationLabel(run.createdAt, run.finishedAt),
    statusLabel: workflowRunStatusKey(run.status, run.waitingReason),
    statusVariant: workflowRunStatusVariant(run.status, run.waitingReason),
    reasonLabel: run.reason ? workflowRunReasonKey(run.reason) : null,
    waitingReasonLabel: run.waitingReason ? workflowWaitReasonKey(run.waitingReason) : null,
  }));
}

function durationLabel(startedAt: string, finishedAt: string | null): string {
  if (!finishedAt) return 'workflow.runs.inProgress';
  const started = Date.parse(startedAt);
  const finished = Date.parse(finishedAt);
  if (!Number.isFinite(started) || !Number.isFinite(finished) || finished < started) {
    return '—';
  }
  const seconds = Math.floor((finished - started) / 1000);
  const minutes = Math.floor(seconds / 60);
  return minutes > 0 ? `${minutes}m ${String(seconds % 60).padStart(2, '0')}s` : `${seconds}s`;
}
