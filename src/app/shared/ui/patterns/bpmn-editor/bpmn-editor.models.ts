export type FlowNodeKind = 'start' | 'end' | 'task' | 'userTask' | 'gateway' | 'wait' | 'waitBoundary' | 'note' | 'unsupported';

export interface FlowNode {
  readonly id: string;
  readonly kind: FlowNodeKind;
  readonly name: string;
  readonly block: string | null;
  readonly modelRole: string | null;
  readonly retry: number | null;
  readonly maxRounds: number | null;
  readonly retryDelays?: string | null;
  readonly maxWaitMinutes?: number | null;
  readonly attachedToRef?: string | null;
}

export interface FlowEdge {
  readonly id: string;
  readonly source: string;
  readonly target: string;
  readonly name: string;
  readonly when: string | null;
}

export interface FlowGraph {
  readonly nodes: readonly FlowNode[];
  readonly edges: readonly FlowEdge[];
}

export interface FlowNodePatch {
  readonly name?: string;
  readonly modelRole?: string;
  readonly retry?: number;
  readonly maxRounds?: number;
  readonly retryDelays?: string | null;
  readonly maxWaitMinutes?: number | null;
}

export interface FlowEdgePatch {
  readonly name?: string;
  readonly when?: string;
}

export interface NewFlowNode {
  readonly kind: 'task' | 'userTask' | 'gateway' | 'end';
  readonly block: string;
  readonly name: string;
}
