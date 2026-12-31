export type FlowNodeKind =
  | 'start'
  | 'end'
  | 'task'
  | 'userTask'
  | 'gateway'
  | 'wait'
  | 'waitBoundary'
  | 'note'
  | 'unsupported';

export interface FlowNode {
  readonly id: string;
  readonly kind: FlowNodeKind;
  readonly name: string;
  readonly block: string | null;
  readonly provider?: string | null;
  readonly model?: string | null;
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
  readonly condition: string | null;
  readonly order: number | null;
  readonly isDefault: boolean;
}

export interface FlowGraph {
  readonly nodes: readonly FlowNode[];
  readonly edges: readonly FlowEdge[];
}

export interface FlowNodePatch {
  readonly name?: string;
  readonly provider?: string | null;
  readonly model?: string | null;
  readonly modelRole?: string;
  readonly retry?: number;
  readonly maxRounds?: number;
  readonly retryDelays?: string | null;
  readonly maxWaitMinutes?: number | null;
}

export interface FlowEdgePatch {
  readonly name?: string;
  readonly when?: string | null;
  readonly condition?: string | null;
  readonly order?: number;
  readonly isDefault?: boolean;
}

export interface NewFlowNode {
  readonly kind: 'task' | 'userTask' | 'gateway' | 'end' | 'wait';
  readonly block: string;
  readonly name: string;
}

export interface BpmnPanelBlock {
  readonly key: string;
  readonly service: string;
  readonly name: string;
  readonly usesAi: boolean;
  readonly defaultModelRole: string | null;
  readonly needs: readonly { readonly key: string; readonly label: string }[];
  readonly gives: readonly { readonly key: string; readonly label: string }[];
  readonly prompts: readonly { readonly key: string; readonly name: string }[];
}

export interface BpmnModelOption {
  readonly provider: string;
  readonly model: string;
}

export interface BpmnBlockModels {
  readonly models: readonly BpmnModelOption[];
  readonly aliases: Readonly<Record<string, BpmnModelOption>>;
}

export interface BpmnPanelLabels {
  readonly bpmn: Readonly<Record<string, string>>;
  readonly ai: string;
  readonly aiTask: string;
  readonly prompt: string;
  readonly block: string;
  readonly provider: string;
  readonly maxWait: string;
  readonly model: string;
  readonly noModelsAvailable: string;
  readonly claude: string;
  readonly codex: string;
  readonly agy: string;
  readonly retryDelays: string;
  readonly needs: string;
  readonly gives: string;
  readonly needsGives: string;
  readonly editPrompt: string;
  readonly rounds: string;
  readonly implementation: string;
  readonly when: string;
  readonly condition: string;
  readonly order: string;
  readonly default: string;
  readonly endBehavior: string;
  readonly done: string;
  readonly stop: string;
  readonly errorBoundary: string;
}

export interface BpmnPanelContext {
  readonly blocks: Readonly<Record<string, readonly BpmnPanelBlock[]>>;
  readonly modelsByBlock: ReadonlyMap<string, BpmnBlockModels>;
  readonly functions: readonly string[];
  readonly labels: BpmnPanelLabels;
}

export const EMPTY_BPMN_PANEL: BpmnPanelContext = {
  blocks: {},
  modelsByBlock: new Map(),
  functions: [],
  labels: {
    bpmn: {},
    ai: '',
    aiTask: '',
    prompt: '',
    block: '',
    provider: '',
    maxWait: '',
    model: '',
    noModelsAvailable: '',
    claude: '',
    codex: '',
    agy: '',
    retryDelays: '',
    needs: '',
    gives: '',
    needsGives: '',
    editPrompt: '',
    rounds: '',
    implementation: '',
    when: '',
    condition: '',
    order: '',
    default: '',
    endBehavior: '',
    done: '',
    stop: '',
    errorBoundary: '',
  },
};
