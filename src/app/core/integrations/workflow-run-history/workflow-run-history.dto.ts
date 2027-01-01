export interface WorkflowRunDto {
  readonly runId: string;
  readonly flowKey: string;
  readonly version: number;
  readonly status: string;
  readonly reason: string | null;
  readonly createdAt: string;
  readonly finishedAt: string | null;
  readonly waitingReason: string | null;
  readonly waitingUntil: string | null;
}

/** What a translation run was for. The flow engine does not know it; novel-translate does. */
export type TranslationRunKind = 'TRANSLATE' | 'FIX' | 'REMEMBER';

export interface ChapterRunDto extends WorkflowRunDto {
  readonly kind?: TranslationRunKind;
}

export interface WorkflowRunTimelineRunDto extends WorkflowRunDto {
  readonly businessKey: string;
}

export type WorkflowStepState = 'DONE' | 'RUNNING' | 'WAITING' | 'FAILED' | 'SKIPPED';
export type WorkflowStepKind = 'TASK' | 'BRANCH' | 'ROUNDS' | 'DONE' | 'STOP';

export interface WorkflowTokenUsageDto {
  readonly inputTokens: number;
  readonly outputTokens: number;
  readonly cachedInputTokens: number;
}

export interface WorkflowAiCallDto {
  readonly taskId: string;
  readonly attempt: number;
  readonly model: string | null;
  readonly status: string;
  readonly usage: WorkflowTokenUsageDto | null;
}

export interface WorkflowStepNoteDto {
  readonly seq?: number;
  readonly at?: string;
  readonly nodeId?: string;
  readonly block?: string;
  readonly event?: string;
  readonly round?: number;
  readonly attempt?: number;
  readonly outcome?: string;
  readonly model?: string;
  readonly taskId?: string;
  readonly promptVersions?: Readonly<Record<string, string | number>>;
  readonly errorCode?: string;
  readonly message?: string;
  readonly waitReason?: string;
  readonly until?: string;
  readonly status?: string;
  readonly reason?: string;
}

export interface WorkflowStepDto {
  readonly nodeId: string;
  readonly name: string;
  readonly kind: WorkflowStepKind;
  readonly block: string | null;
  readonly state: WorkflowStepState;
  readonly startedAt: string | null;
  readonly endedAt: string | null;
  readonly round: number | null;
  readonly outcome: string | null;
  readonly notes: readonly WorkflowStepNoteDto[];
  readonly aiCalls?: readonly WorkflowAiCallDto[];
}

export interface WorkflowRunTimelineDto {
  readonly run: WorkflowRunTimelineRunDto;
  readonly xml: string;
  readonly steps: readonly WorkflowStepDto[];
}

export interface WorkflowTaskDto {
  readonly taskId: string;
  readonly status: string;
  readonly errorCode: string | null;
  readonly errorMessage: string | null;
  readonly provider: string | null;
  readonly model: string | null;
  readonly createdAt: string | null;
  readonly startedAt: string | null;
  readonly finishedAt: string | null;
  readonly prompt: string | null;
  readonly input?: Readonly<Record<string, unknown>> | null;
  readonly outputSchema: Readonly<Record<string, unknown>> | null;
  readonly result: unknown | null;
  readonly rawText: string | null;
  readonly usage?: WorkflowTokenUsageDto | null;
}
