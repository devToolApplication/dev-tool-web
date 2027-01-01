import type { BadgeVariant } from '@shared/ui/data-display/badge/badge.component';
import type {
  BpmnElementMarker,
  BpmnElementOverlay,
} from '@shared/ui/patterns/bpmn-editor/bpmn-editor.adapter';
import type {
  WorkflowAiCallDto,
  WorkflowStepDto,
  WorkflowStepNoteDto,
  WorkflowStepState,
} from '@core/integrations/workflow-run-history/workflow-run-history.dto';
import type { TableConfig } from '@shared/ui/patterns/table/table-config.model';
import { readTokenUsage } from '../../models/token-usage';
export {
  workflowRunReasonKey,
  workflowRunOutcomeKey,
  workflowRunErrorCodeKey,
  workflowRunStatusKey,
  workflowRunStatusVariant,
  workflowWaitReasonKey,
} from '@core/integrations/workflow-run-history/workflow-run-history.vm';
import {
  workflowRunErrorCodeKey,
  workflowRunOutcomeKey,
  workflowWaitReasonKey,
} from '@core/integrations/workflow-run-history/workflow-run-history.vm';

type WorkflowDiagramState = 'done' | 'running' | 'waiting' | 'failed' | 'skipped';

export interface WorkflowStepNoteView extends WorkflowStepNoteDto {
  readonly errorCodeLabel: string | null;
  readonly waitReasonLabel: string | null;
}

export interface WorkflowStepView extends Omit<WorkflowStepDto, 'notes' | 'aiCalls'> {
  readonly duration: string | null;
  readonly stateLabel: string;
  readonly stateVariant: BadgeVariant;
  readonly outcomeLabel: string | null;
  readonly notes: readonly WorkflowStepNoteView[];
  readonly aiCalls?: readonly WorkflowAiCallDto[];
}

export interface BpmnRunView {
  readonly markers: readonly BpmnElementMarker[];
  readonly overlays: readonly BpmnElementOverlay[];
}

export interface WorkflowTimelineRow {
  readonly id: string;
  readonly nodeId: string;
  readonly name: string;
  readonly block: string | null;
  readonly taskIds: readonly string[];
  readonly kind: 'step' | 'wait';
  readonly state: WorkflowStepState;
  readonly attempt: number | null;
  readonly startedAt: string;
  readonly endedAt: string;
  readonly durationMs: number;
  readonly durationLabel: string;
  readonly leftPercent: number;
  readonly widthPercent: number;
  readonly stateLabel: string;
  readonly stateVariant: BadgeVariant;
  readonly outcomeLabel: string | null;
  readonly waitReasonLabel: string | null;
  readonly until: string | null;
  readonly errorCodeLabel: string | null;
  readonly errorMessage: string | null;
  readonly error: boolean;
  readonly notes: readonly WorkflowStepNoteView[];
  readonly aiCalls: readonly WorkflowAiCallDto[];
  readonly details: {
    readonly models: readonly string[];
    readonly attempts: readonly number[];
    readonly errorCodes: readonly string[];
    readonly messages: readonly string[];
    readonly waitReasons: readonly string[];
  };
}

export interface WorkflowAiCallTableRow {
  readonly taskId: string;
  readonly attempt: string;
  readonly model: string;
  readonly inputTokens: string;
  readonly cachedInputTokens: string;
  readonly outputTokens: string;
  readonly totalTokens: string;
}

export const WORKFLOW_AI_CALL_TABLE_CONFIG: TableConfig<WorkflowAiCallTableRow> = {
  rowKey: (row) => row.taskId,
  mobileLayout: 'cards',
  columns: [
    {
      key: 'attempt',
      header: 'workflow.runs.token.attempt',
      type: 'text',
      value: (row) => row.attempt,
      mobilePriority: 1,
    },
    {
      key: 'model',
      header: 'workflow.runs.note.model',
      type: 'text',
      value: (row) => row.model,
      mobilePriority: 1,
    },
    {
      key: 'inputTokens',
      header: 'workflow.runs.token.input',
      type: 'text',
      align: 'end',
      mono: true,
      value: (row) => row.inputTokens,
      mobilePriority: 2,
    },
    {
      key: 'cachedInputTokens',
      header: 'workflow.runs.token.cachedInput',
      type: 'text',
      align: 'end',
      mono: true,
      value: (row) => row.cachedInputTokens,
      mobilePriority: 2,
    },
    {
      key: 'outputTokens',
      header: 'workflow.runs.token.output',
      type: 'text',
      align: 'end',
      mono: true,
      value: (row) => row.outputTokens,
      mobilePriority: 3,
    },
    {
      key: 'totalTokens',
      header: 'workflow.runs.token.resultTotal',
      type: 'text',
      align: 'end',
      mono: true,
      value: (row) => row.totalTokens,
      mobilePriority: 3,
      cardAside: true,
    },
  ],
};

export interface WorkflowTimelineAxisTick {
  readonly label: string;
  readonly percent: number;
}

export interface WorkflowTimelineProjection {
  readonly rows: readonly WorkflowTimelineRow[];
  readonly axisTicks: readonly WorkflowTimelineAxisTick[];
  readonly workingTimeMs: number;
  readonly waitingTimeMs: number;
  readonly totalTimeMs: number;
  readonly errorCount: number;
}

export function formatDuration(startedAt: string | null, endedAt: string | null): string | null {
  if (!startedAt || !endedAt) return null;
  const started = Date.parse(startedAt);
  const ended = Date.parse(endedAt);
  if (!Number.isFinite(started) || !Number.isFinite(ended) || ended < started) return null;

  const seconds = Math.floor((ended - started) / 1000);
  const hours = Math.floor(seconds / 3600);
  const minutes = Math.floor((seconds % 3600) / 60);
  const remainder = seconds % 60;
  if (hours > 0) return `${hours}h ${String(minutes).padStart(2, '0')}m`;
  if (minutes > 0) return `${minutes}m ${String(remainder).padStart(2, '0')}s`;
  return `${remainder}s`;
}

export function toWorkflowStepViews(
  steps: readonly WorkflowStepDto[],
): readonly WorkflowStepView[] {
  return steps.map((step) => ({
    ...step,
    duration: formatDuration(step.startedAt, step.endedAt),
    stateLabel: `workflow.runs.stepState.${step.state}`,
    stateVariant: stepStateVariant(step.state),
    outcomeLabel: step.outcome ? workflowRunOutcomeKey(step.outcome) : null,
    aiCalls: workflowAiCallsForStep(step),
    notes: step.notes.map((note) => ({
      ...note,
      errorCodeLabel: note.errorCode ? workflowRunErrorCodeKey(note.errorCode) : null,
      waitReasonLabel: note.waitReason ? workflowWaitReasonKey(note.waitReason) : null,
    })),
  }));
}

export function workflowAiCallsForStep(step: WorkflowStepDto): readonly WorkflowAiCallDto[] {
  if (step.aiCalls !== undefined) {
    const calls = new Map<string, WorkflowAiCallDto>();
    for (const call of step.aiCalls) {
      if (!calls.has(call.taskId)) {
        calls.set(call.taskId, { ...call, usage: readTokenUsage(call.usage) });
      }
    }
    return [...calls.values()];
  }

  const calls = new Map<string, WorkflowAiCallDto>();
  for (const note of step.notes) {
    if (!note.taskId || calls.has(note.taskId)) continue;
    calls.set(note.taskId, {
      taskId: note.taskId,
      attempt: note.attempt ?? 1,
      model: note.model ?? null,
      status: note.status ?? (note.errorCode ? 'FAILED' : step.state),
      usage: null,
    });
  }
  return [...calls.values()];
}

export function deriveWorkflowTimeline(
  steps: readonly WorkflowStepDto[],
  runStartedAt: string,
  runEndedAt: string | null,
  nowMs: number,
): WorkflowTimelineProjection {
  const startMs = Date.parse(runStartedAt);
  const safeStartMs = Number.isFinite(startMs) ? startMs : nowMs;
  const endMs = parseTime(runEndedAt) ?? nowMs;
  const totalTimeMs = Math.max(0, endMs - safeStartMs);
  const rows = steps.flatMap((step) => timelineRowsForStep(step, safeStartMs, nowMs, totalTimeMs));
  rows.sort((left, right) => Date.parse(left.startedAt) - Date.parse(right.startedAt));
  const waitingTimeMs = rows
    .filter((row) => row.kind === 'wait')
    .reduce((total, row) => total + row.durationMs, 0);
  const stepTimeMs = rows
    .filter((row) => row.kind === 'step')
    .reduce((total, row) => total + row.durationMs, 0);
  const waitOverlapMs = rows
    .filter((row) => row.kind === 'wait')
    .reduce(
      (total, wait) =>
        total +
        rows
          .filter((row) => row.kind === 'step')
          .reduce((overlap, step) => overlap + intervalOverlapMs(step, wait), 0),
      0,
    );
  const errorCount = rows.filter((row) => row.kind === 'step' && row.error).length;

  return {
    rows,
    axisTicks: axisTicks(totalTimeMs),
    workingTimeMs: Math.max(0, stepTimeMs - waitOverlapMs),
    waitingTimeMs,
    totalTimeMs,
    errorCount,
  };
}

function intervalOverlapMs(left: WorkflowTimelineRow, right: WorkflowTimelineRow): number {
  const start = Math.max(Date.parse(left.startedAt), Date.parse(right.startedAt));
  const end = Math.min(Date.parse(left.endedAt), Date.parse(right.endedAt));
  return Math.max(0, end - start);
}

export function filterWorkflowTimelineRows(
  rows: readonly WorkflowTimelineRow[],
  onlyErrorsAndWaits: boolean,
): readonly WorkflowTimelineRow[] {
  return onlyErrorsAndWaits ? rows.filter((row) => row.kind === 'wait' || row.error) : rows;
}

function timelineRowsForStep(
  step: WorkflowStepDto,
  runStartMs: number,
  nowMs: number,
  totalTimeMs: number,
): WorkflowTimelineRow[] {
  const notes = sortStepNotes(step.notes);
  const aiCalls = workflowAiCallsForStep(step);
  const runs = stepRuns(step, notes);
  const rows: WorkflowTimelineRow[] = runs.map((run, index) => {
    const last = index === runs.length - 1;
    const errorNote = run.notes.find((note) => note.errorCode);
    const failed = !!errorNote || (last && step.state === 'FAILED');
    // A run cut off by a wait is over, even while the step itself is still waiting.
    const parked = run.notes.some((note) => note.event === 'WAITING');
    const state = failed ? 'FAILED' : !last || parked ? 'DONE' : step.state;
    return makeTimelineRow({
      id: `${step.nodeId}:attempt:${index + 1}`,
      nodeId: step.nodeId,
      name: step.name,
      block: step.block,
      kind: 'step',
      state,
      attempt: runs.length > 1 ? index + 1 : laterAttempt(run.notes),
      startedAt: run.startedAt ?? new Date(runStartMs).toISOString(),
      endedAt:
        run.endedAt ?? runs[index + 1]?.startedAt ?? step.endedAt ?? new Date(nowMs).toISOString(),
      runStartMs,
      totalTimeMs,
      outcome: last ? step.outcome : null,
      errorCode: errorNote?.errorCode ?? null,
      notes: run.notes.map(toWorkflowStepNoteView),
      aiCalls,
    });
  });

  notes.forEach((note, index) => {
    if (note.event !== 'WAITING' || !note.at) return;
    const next = notes
      .slice(index + 1)
      .find((candidate) => ['STARTED', 'FINISHED'].includes(candidate.event ?? ''));
    const pending = !next && step.state === 'WAITING' && !step.endedAt;
    rows.push(
      makeTimelineRow({
        id: `${step.nodeId}:wait:${index}`,
        nodeId: step.nodeId,
        name: step.name,
        block: step.block,
        kind: 'wait',
        state: pending ? 'WAITING' : 'DONE',
        stateLabel: pending ? undefined : 'workflow.runs.stepState.WAIT_FINISHED',
        attempt: note.attempt ?? null,
        startedAt: note.at,
        endedAt: next?.at ?? step.endedAt ?? new Date(nowMs).toISOString(),
        runStartMs,
        totalTimeMs,
        outcome: null,
        errorCode: null,
        waitReason: note.waitReason,
        until: pending ? (note.until ?? null) : null,
        notes: [toWorkflowStepNoteView(note)],
      }),
    );
  });
  return rows;
}

interface StepRun {
  readonly startedAt: string | null;
  endedAt: string | null;
  readonly notes: WorkflowStepNoteDto[];
}

/**
 * One entry each time the block actually ran: from STARTED until it finished or had to wait.
 * The backend keeps the attempt number when a parked step resumes, so the events decide, not the number.
 */
function stepRuns(
  step: WorkflowStepDto,
  notes: readonly WorkflowStepNoteDto[],
): readonly StepRun[] {
  const runs: StepRun[] = [];
  let open: StepRun | null = null;
  const begin = (note: WorkflowStepNoteDto): StepRun => {
    const run: StepRun = {
      startedAt: runs.length ? (note.at ?? null) : (step.startedAt ?? note.at ?? null),
      endedAt: null,
      notes: [],
    };
    runs.push(run);
    return run;
  };

  for (const note of notes) {
    if (note.event === 'STARTED') {
      open = begin(note);
      open.notes.push(note);
    } else if (note.event === 'WAITING' || note.event === 'FINISHED') {
      // Without a STARTED in between, a second closing note still belongs to the run before it.
      const run: StepRun = open ?? runs.at(-1) ?? begin(note);
      run.notes.push(note);
      run.endedAt ??= note.at ?? null;
      open = null;
    } else {
      (open ?? runs.at(-1) ?? (open = begin(note))).notes.push(note);
    }
  }
  return runs.length ? runs : [{ startedAt: step.startedAt, endedAt: null, notes: [] }];
}

/** A lone run still says which attempt it was when it was not the first one. */
function laterAttempt(notes: readonly WorkflowStepNoteDto[]): number | null {
  const attempt = Math.max(1, ...notes.map((note) => note.attempt ?? 1));
  return attempt > 1 ? attempt : null;
}

function sortStepNotes(notes: readonly WorkflowStepNoteDto[]): readonly WorkflowStepNoteDto[] {
  return notes
    .map((note, index) => ({ note, index, at: parseTime(note.at) }))
    .sort((left, right) => {
      if (
        left.note.seq !== undefined &&
        right.note.seq !== undefined &&
        left.note.seq !== right.note.seq
      ) {
        return left.note.seq - right.note.seq;
      }
      if (left.at !== null && right.at !== null && left.at !== right.at) return left.at - right.at;
      return left.index - right.index;
    })
    .map(({ note }) => note);
}

function makeTimelineRow(input: {
  readonly id: string;
  readonly nodeId: string;
  readonly name: string;
  readonly block: string | null;
  readonly kind: 'step' | 'wait';
  readonly state: WorkflowStepState;
  readonly stateLabel?: string;
  readonly attempt: number | null;
  readonly startedAt: string;
  readonly endedAt: string;
  readonly runStartMs: number;
  readonly totalTimeMs: number;
  readonly outcome: string | null;
  readonly errorCode: string | null;
  readonly waitReason?: string;
  readonly until?: string | null;
  readonly notes?: readonly WorkflowStepNoteView[];
  readonly aiCalls?: readonly WorkflowAiCallDto[];
}): WorkflowTimelineRow {
  const startedMs = parseTime(input.startedAt) ?? input.runStartMs;
  const endedMs = Math.max(startedMs, parseTime(input.endedAt) ?? startedMs);
  const durationMs = endedMs - startedMs;
  const notes = input.notes ?? [];
  const taskIds = new Set(notes.map((note) => note.taskId).filter(Boolean));
  const errorCodeLabel = input.errorCode ? workflowRunErrorCodeKey(input.errorCode) : null;
  const errorMessage = input.errorCode
    ? (notes.find((note) => note.errorCode === input.errorCode && note.message)?.message ?? null)
    : null;
  return {
    id: input.id,
    nodeId: input.nodeId,
    name: input.name,
    block: input.block,
    taskIds: [
      ...new Set(notes.map((note) => note.taskId).filter((taskId): taskId is string => !!taskId)),
    ],
    aiCalls: (input.aiCalls ?? []).filter((call) => taskIds.has(call.taskId)),
    kind: input.kind,
    state: input.state,
    attempt: input.attempt,
    startedAt: input.startedAt,
    endedAt: input.endedAt,
    durationMs,
    durationLabel: durationLabelFromMs(durationMs),
    leftPercent: input.totalTimeMs ? ((startedMs - input.runStartMs) / input.totalTimeMs) * 100 : 0,
    widthPercent: input.totalTimeMs ? (durationMs / input.totalTimeMs) * 100 : 0,
    stateLabel: input.stateLabel ?? `workflow.runs.stepState.${input.state}`,
    stateVariant: stepStateVariant(input.state),
    outcomeLabel: input.outcome ? workflowRunOutcomeKey(input.outcome) : null,
    waitReasonLabel: input.waitReason ? workflowWaitReasonKey(input.waitReason) : null,
    until: input.until ?? null,
    errorCodeLabel,
    errorMessage,
    error: input.kind === 'step' && (input.state === 'FAILED' || !!input.errorCode),
    notes,
    details: {
      models: uniqueValues(notes.map((note) => note.model)),
      attempts: uniqueValues(notes.map((note) => note.attempt)),
      errorCodes: uniqueValues(
        notes.map((note) => (note.errorCode ? workflowRunErrorCodeKey(note.errorCode) : null)),
      ),
      messages: uniqueValues(notes.map((note) => note.message)),
      waitReasons: uniqueValues(
        notes.map((note) => (note.waitReason ? workflowWaitReasonKey(note.waitReason) : null)),
      ),
    },
  };
}

function uniqueValues<T>(values: readonly (T | null | undefined)[]): T[] {
  return [
    ...new Set(
      values.filter((value): value is T => value !== null && value !== undefined && value !== ''),
    ),
  ];
}

function toWorkflowStepNoteView(note: WorkflowStepNoteDto): WorkflowStepNoteView {
  return {
    ...note,
    errorCodeLabel: note.errorCode ? workflowRunErrorCodeKey(note.errorCode) : null,
    waitReasonLabel: note.waitReason ? workflowWaitReasonKey(note.waitReason) : null,
  };
}

function axisTicks(totalTimeMs: number): readonly WorkflowTimelineAxisTick[] {
  return Array.from({ length: 7 }, (_, index) => {
    const percent = (index / 6) * 100;
    return { percent, label: durationLabelFromMs((totalTimeMs * index) / 6) };
  });
}

function durationLabelFromMs(durationMs: number): string {
  const seconds = Math.floor(Math.max(0, durationMs) / 1000);
  const hours = Math.floor(seconds / 3600);
  const minutes = Math.floor((seconds % 3600) / 60);
  const remainder = seconds % 60;
  if (hours > 0) return `${hours}h ${String(minutes).padStart(2, '0')}m`;
  if (minutes > 0) return `${minutes}m ${String(remainder).padStart(2, '0')}s`;
  return `${remainder}s`;
}

function parseTime(value: string | null | undefined): number | null {
  if (!value) return null;
  const parsed = Date.parse(value);
  return Number.isFinite(parsed) ? parsed : null;
}

export function formatTimelineDuration(durationMs: number): string {
  return durationLabelFromMs(durationMs);
}

function stepStateVariant(state: WorkflowStepDto['state']): BadgeVariant {
  switch (state) {
    case 'DONE':
      return 'success';
    case 'RUNNING':
      return 'info';
    case 'WAITING':
      return 'warning';
    case 'FAILED':
      return 'danger';
    case 'SKIPPED':
      return 'muted';
  }
}

export function toBpmnRunView(steps: readonly WorkflowStepDto[]): BpmnRunView {
  const grouped = new Map<string, WorkflowStepDto[]>();
  for (const step of steps) {
    const visits = grouped.get(step.nodeId);
    if (visits) visits.push(step);
    else grouped.set(step.nodeId, [step]);
  }

  const markers: BpmnElementMarker[] = [];
  const overlays: BpmnElementOverlay[] = [];
  for (const [id, visits] of grouped) {
    const latest = visits.at(-1);
    if (!latest) continue;
    const marker = markerFor(latest);
    markers.push({ id, marker: `app-bpmn-run-${marker}` });
    const count = visits.reduce(
      (total, visit) =>
        total +
        Math.max(
          1,
          visit.notes.filter((note) => note.event === 'STARTED').length,
          ...visit.notes.map((note) => note.attempt ?? 1),
        ),
      0,
    );
    if (count > 1) {
      overlays.push({ id, label: `×${count}`, className: `app-bpmn-overlay--${marker}` });
    }
  }
  return { markers, overlays };
}

function markerFor(latest: WorkflowStepDto): WorkflowDiagramState {
  if (latest.state === 'RUNNING') return 'running';
  if (latest.state === 'WAITING') return 'waiting';
  if (latest.state === 'FAILED') return 'failed';
  if (latest.state === 'SKIPPED') return 'skipped';
  return 'done';
}
