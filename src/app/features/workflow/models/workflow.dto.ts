export interface LocalizedText {
  readonly vi: string;
  readonly en: string;
}

export interface DataTagDto {
  readonly key: string;
  readonly label: LocalizedText;
}

export interface BlockOutcomeDto {
  readonly key: string;
  readonly label: LocalizedText;
  readonly gives: readonly DataTagDto[];
}

export interface PromptRefDto {
  readonly key: string;
  readonly name: LocalizedText;
}

export interface BlockDto {
  readonly key: string;
  readonly service: string;
  readonly group: LocalizedText;
  readonly name: LocalizedText;
  readonly description: LocalizedText;
  readonly kind: 'service' | 'human';
  readonly needs: readonly DataTagDto[];
  readonly gives: readonly DataTagDto[];
  readonly revokes: readonly string[];
  readonly outcomes: readonly BlockOutcomeDto[];
  readonly usesAi: boolean;
  readonly defaultModelRole: string | null;
  readonly prompts: readonly PromptRefDto[];
  readonly variables?: readonly DataTagDto[];
  readonly live: boolean;
}

export interface WorkflowModelDto {
  readonly provider: string;
  readonly model: string;
}

export interface BlockModelsDto {
  readonly models: readonly WorkflowModelDto[];
  readonly aliases: Readonly<Record<string, WorkflowModelDto>>;
}

export interface ModelRoleDto {
  readonly key: string;
  readonly name: LocalizedText;
  readonly hint: LocalizedText;
}

export interface FlowSummaryDto {
  readonly key: string;
  readonly name: string;
  readonly publishedVersion: number | null;
  readonly hasDraft: boolean;
  readonly updatedAt: string | null;
  readonly service?: string;
}

export interface FlowDetailDto {
  readonly key: string;
  readonly name: string;
  readonly xml: string;
  readonly publishedVersion: number | null;
  readonly hasDraft: boolean;
  readonly revision: number;
  readonly startGives: readonly string[];
  readonly endNeeds: readonly string[];
  readonly service?: string;
}

export interface SaveDraftRequest {
  readonly xml: string;
  readonly revision: number;
}

export interface PublishRequest {
  readonly revision: number;
}

export interface WorkflowFieldErrorDto {
  readonly field: string | null;
  readonly code: string;
  readonly message: string;
  readonly allowed?: unknown;
}

export interface PromptRevisionDto {
  readonly version: number;
  readonly text: string;
  readonly updatedBy: string | null;
  readonly updatedAt: string | null;
}

export interface PromptDto extends PromptRevisionDto {
  readonly key: string;
  readonly history: readonly PromptRevisionDto[];
}

export interface SavePromptRequest {
  readonly text: string;
  readonly baseVersion: number;
}

export interface PromptPreviewDto {
  readonly prompt: string;
}
