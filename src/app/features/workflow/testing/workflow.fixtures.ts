import type { FlowEdge, FlowGraph, FlowNode } from '../../../shared/ui/patterns/bpmn-editor/bpmn-editor.models';
import { DEMO_BLOCKS, DEMO_ROLES } from '../api/demo/demo-catalog';
import type { BlockDto } from '../models/workflow.dto';
import type { FlowRules } from '../models/flow-check';

const node = (id: string, kind: FlowNode['kind'], block: string | null, name: string): FlowNode => ({
  id,
  kind,
  block,
  name,
  modelRole: block === 'translate' || block === 'fix' ? 'translate' : block === 'qa' ? 'review' : null,
  retry: null,
  maxRounds: block === 'rounds' ? 5 : null,
  retryDelays: null,
  maxWaitMinutes: null,
  attachedToRef: null,
});

const edge = (id: string, source: string, target: string, when: string | null = null): FlowEdge => ({
  id,
  source,
  target,
  name: '',
  when,
  condition: null,
  order: null,
  isDefault: false,
});

export const RULES: FlowRules = {
  blocks: new Map<string, BlockDto>(DEMO_BLOCKS.map((block) => [block.key, block])),
  roleKeys: new Set(DEMO_ROLES.map((role) => role.key)),
  startGives: ['source'],
  endNeeds: ['translation'],
};

export const aFlow = (): FlowGraph => ({
  nodes: [
    node('start', 'start', null, 'Bắt đầu'),
    node('translate', 'task', 'translate', 'Dịch chương'),
    node('qa', 'task', 'qa', 'Chấm bản dịch'),
    node('result', 'gateway', 'branch', 'Kết quả chấm'),
    node('summary', 'task', 'summary', 'Tóm tắt chương'),
    node('done', 'end', 'done', 'Xong'),
    node('rounds', 'gateway', 'rounds', 'Còn lượt sửa?'),
    node('fix', 'task', 'fix', 'Sửa theo góp ý'),
    node('stopRounds', 'end', 'stop', 'Dừng: quá lượt'),
    node('stopBlocked', 'end', 'stop', 'Dừng: bị chặn'),
  ],
  edges: [
    edge('f1', 'start', 'translate'),
    edge('f2', 'translate', 'qa'),
    edge('f3', 'qa', 'result'),
    edge('pass', 'result', 'summary', 'pass'),
    edge('blocked', 'result', 'stopBlocked', 'blocked'),
    edge('fail', 'result', 'rounds', 'fail'),
    edge('retry', 'rounds', 'fix', 'retry'),
    edge('over', 'rounds', 'stopRounds', 'over'),
    edge('f4', 'fix', 'qa'),
    edge('f5', 'summary', 'done'),
  ],
});

export const patchEdge = (graph: FlowGraph, id: string, patch: Partial<FlowEdge>): FlowGraph => ({
  ...graph,
  edges: graph.edges.map((flowEdge) => flowEdge.id === id ? { ...flowEdge, ...patch } : flowEdge),
});

export const patchNode = (graph: FlowGraph, id: string, patch: Partial<FlowNode>): FlowGraph => ({
  ...graph,
  nodes: graph.nodes.map((flowNode) => flowNode.id === id ? { ...flowNode, ...patch } : flowNode),
});

export const dropEdge = (graph: FlowGraph, id: string): FlowGraph => ({
  ...graph,
  edges: graph.edges.filter((flowEdge) => flowEdge.id !== id),
});

export const dropNode = (graph: FlowGraph, id: string): FlowGraph => ({
  nodes: graph.nodes.filter((flowNode) => flowNode.id !== id),
  edges: graph.edges.filter((flowEdge) => flowEdge.source !== id && flowEdge.target !== id),
});

export const addEdge = (graph: FlowGraph, id: string, source: string, target: string, when: string | null = null): FlowGraph => ({
  ...graph,
  edges: [...graph.edges, edge(id, source, target, when)],
});
