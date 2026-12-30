import type { FlowEdge, FlowGraph, FlowNode, FlowNodeKind } from './bpmn-editor.models';

interface ModdleElement {
  readonly $type: string;
  readonly id?: string;
  readonly name?: string;
  readonly text?: string;
  readonly eventDefinitions?: readonly ModdleElement[];
  readonly attachedToRef?: ModdleElement;
  readonly rootElements?: readonly ModdleElement[];
  readonly flowElements?: readonly ModdleElement[];
  readonly artifacts?: readonly ModdleElement[];
  readonly participants?: readonly ModdleElement[];
  readonly sourceRef?: ModdleElement;
  readonly targetRef?: ModdleElement;
  readonly default?: ModdleElement;
  readonly block?: string;
  readonly provider?: string;
  readonly model?: string;
  readonly modelRole?: string;
  readonly retry?: number;
  readonly maxRounds?: number;
  readonly retryDelays?: string;
  readonly maxWaitMinutes?: number;
  readonly when?: string;
  readonly condition?: string;
  readonly order?: number;
}

export interface ModdleDefinitions extends ModdleElement {
  readonly rootElements?: readonly ModdleElement[];
}

const NODE_KINDS: Readonly<Record<string, FlowNodeKind>> = {
  'bpmn:StartEvent': 'start',
  'bpmn:EndEvent': 'end',
  'bpmn:Task': 'task',
  'bpmn:ServiceTask': 'task',
  'bpmn:UserTask': 'userTask',
  'bpmn:ExclusiveGateway': 'gateway',
  'bpmn:TextAnnotation': 'note',
};

function nodeKind(element: ModdleElement): FlowNodeKind {
  if (
    element.$type === 'bpmn:IntermediateCatchEvent' &&
    element.block === 'wait' &&
    element.eventDefinitions?.length === 1 &&
    element.eventDefinitions[0]?.$type === 'bpmn:SignalEventDefinition'
  )
    return 'wait';
  if (
    element.$type === 'bpmn:BoundaryEvent' &&
    element.eventDefinitions?.length === 1 &&
    element.eventDefinitions[0]?.$type === 'bpmn:ErrorEventDefinition'
  )
    return 'waitBoundary';
  const kind = NODE_KINDS[element.$type];
  if (
    !kind ||
    ((kind === 'start' || kind === 'end') && (element.eventDefinitions?.length ?? 0) > 0)
  ) {
    return 'unsupported';
  }
  return kind;
}

function toNode(element: ModdleElement): FlowNode {
  return {
    id: element.id ?? '',
    kind: nodeKind(element),
    name: element.name ?? element.text ?? '',
    block: element.block ?? null,
    provider: element.provider ?? null,
    model: element.model ?? null,
    modelRole: element.modelRole ?? null,
    retry: element.retry ?? null,
    maxRounds: element.maxRounds ?? null,
    retryDelays: element.retryDelays ?? null,
    maxWaitMinutes: element.maxWaitMinutes ?? null,
    attachedToRef: element.attachedToRef?.id ?? null,
  };
}

function toEdge(element: ModdleElement): FlowEdge {
  return {
    id: element.id ?? '',
    source: element.sourceRef?.id ?? '',
    target: element.targetRef?.id ?? '',
    name: element.name ?? '',
    when: element.when ?? null,
    condition: element.condition ?? null,
    order: element.order ?? null,
    isDefault: element.sourceRef?.default?.id === element.id,
  };
}

export function toFlowGraph(definitions: ModdleDefinitions): FlowGraph {
  const nodes: FlowNode[] = [];
  const edges: FlowEdge[] = [];

  for (const root of definitions.rootElements ?? []) {
    if (root.$type === 'bpmn:Process') {
      for (const element of [...(root.flowElements ?? []), ...(root.artifacts ?? [])]) {
        if (
          element.$type === 'bpmn:DataObject' ||
          element.$type === 'bpmn:DataObjectReference' ||
          element.$type === 'bpmn:Association'
        )
          continue;
        if (element.$type === 'bpmn:SequenceFlow') {
          edges.push(toEdge(element));
        } else {
          nodes.push(toNode(element));
        }
      }
    }

    if (root.$type === 'bpmn:Collaboration') {
      for (const participant of root.participants ?? []) nodes.push(toNode(participant));
    }
  }

  return { nodes, edges };
}
