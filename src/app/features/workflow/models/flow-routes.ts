import type { FlowGraph, FlowNode } from '../../../shared/ui/patterns/bpmn-editor/bpmn-editor.models';
import type { FlowRules } from './flow-check';

export interface RouteRow {
  readonly edgeId: string;
  readonly whens: readonly string[];
  readonly targetId: string;
}

export interface NodeRoutes {
  readonly branched: boolean;
  readonly rows: readonly RouteRow[];
  readonly roundsGateId: string | null;
}

const isBranch = (node: FlowNode): boolean =>
  node.kind === 'gateway' && (node.block === null || node.block === 'branch');

const isRounds = (node: FlowNode): boolean => node.kind === 'gateway' && node.block === 'rounds';

const isRouteGateway = (node: FlowNode): boolean => isBranch(node) || isRounds(node);

export function routesFrom(graph: FlowGraph, nodeId: string): NodeRoutes {
  const rows: RouteRow[] = [];
  let roundsGateId: string | null = null;
  const node = graph.nodes.find((candidate) => candidate.id === nodeId);
  const branched = Boolean(node && isRouteGateway(node)) || graph.edges.some((edge) => {
    if (edge.source !== nodeId) return false;
    const target = graph.nodes.find((candidate) => candidate.id === edge.target);
    return target !== undefined && isRouteGateway(target);
  });

  const visitEdge = (edgeId: string, edgeTarget: string, when: string | null, seen: ReadonlySet<string>, path: readonly string[]) => {
    const target = graph.nodes.find((node) => node.id === edgeTarget);
    const whens = when === null ? path : [...path, when];

    if (!target || !isRouteGateway(target)) {
      rows.push({ edgeId, whens, targetId: edgeTarget });
      return;
    }

    if (isRounds(target)) roundsGateId = target.id;
    if (seen.has(target.id)) return;

    const nextSeen = new Set(seen);
    nextSeen.add(target.id);
    for (const nextEdge of graph.edges) {
      if (nextEdge.source === target.id) {
        visitEdge(nextEdge.id, nextEdge.target, nextEdge.when, nextSeen, whens);
      }
    }
  };

  for (const edge of graph.edges) {
    if (edge.source === nodeId) {
      visitEdge(edge.id, edge.target, edge.when, new Set([nodeId]), []);
    }
  }

  return { branched, roundsGateId, rows };
}

export function conditionsFor(graph: FlowGraph, rules: FlowRules, edgeId: string): readonly string[] {
  const edge = graph.edges.find((candidate) => candidate.id === edgeId);
  const source = graph.nodes.find((node) => node.id === edge?.source);
  if (!edge || !source) return [];
  if (isRounds(source)) return ['retry', 'over'];
  if (!isBranch(source)) return [];

  const incoming = graph.edges.filter((candidate) => candidate.target === source.id);
  if (incoming.length !== 1) return [];
  const branchSourceId = incoming[0]?.source;
  const branchSource = graph.nodes.find((node) => node.id === branchSourceId);
  if (!branchSource || (branchSource.kind !== 'task' && branchSource.kind !== 'userTask')) return [];

  const block = branchSource.block === null ? undefined : rules.blocks.get(branchSource.block);
  const outcomes = block?.outcomes.length ? block.outcomes.map((outcome) => outcome.key) : ['done'];
  return block?.usesAi ? [...outcomes, 'blocked'] : outcomes;
}
