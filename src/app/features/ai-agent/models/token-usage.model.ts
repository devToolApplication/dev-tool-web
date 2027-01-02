export interface TokenCounts {
  readonly newInput: number;
  readonly cachedInput: number;
  readonly output: number;
}

export interface TokenUsageDay extends TokenCounts {
  readonly date: string;
  readonly tasks: number;
}

export interface TokenUsageModel extends TokenCounts {
  readonly model: string;
  readonly provider: string;
  readonly tasks: number;
}

export interface TokenUsageStep extends TokenCounts {
  readonly flowKey: string;
  readonly stepKey: string;
  readonly stepName: string;
  readonly calls: number;
  readonly reruns: number;
}

export interface TokenUsageReport {
  readonly days: readonly TokenUsageDay[];
  readonly models: readonly TokenUsageModel[];
  readonly steps: readonly TokenUsageStep[];
  readonly providers: readonly string[];
  readonly modelOptions: readonly string[];
  readonly dataFrom: string | null;
}

export interface TokenUsageQuery {
  readonly from: string;
  readonly to: string;
  readonly provider?: string;
  readonly model?: string;
}

export interface TokenUsageTotals extends TokenCounts {
  readonly total: number;
  readonly tasks: number;
}

export interface StepRow extends TokenUsageStep {
  readonly total: number;
  readonly percent: number;
  readonly average: number;
}

export interface StepRows {
  readonly current: readonly StepRow[];
  readonly legacy: readonly StepRow[];
  readonly total: number;
}

export interface FlowOption {
  readonly key: string;
  readonly name: string;
  readonly publishedVersion: number;
}

export interface PublishedFlowDiagram {
  readonly key: string;
  readonly name: string;
  readonly version: number;
  readonly xml: string;
}
