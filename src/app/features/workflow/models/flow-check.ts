import type { FlowEdge, FlowGraph, FlowNode } from '../../../shared/ui/patterns/bpmn-editor/bpmn-editor.models';
import type { BlockDto } from './workflow.dto';
import { parseExpression } from './flow-expression';

export type FlowProblemCode =
  | 'START_COUNT'
  | 'UNSUPPORTED'
  | 'NO_BLOCK'
  | 'UNKNOWN_BLOCK'
  | 'UNKNOWN_ROLE'
  | 'UNREACHABLE'
  | 'NO_OUTGOING'
  | 'MANY_OUTGOING'
  | 'BRANCH_REQUIRED'
  | 'BRANCH_SOURCE'
  | 'WHEN_MISSING'
  | 'WHEN_DUPLICATE'
  | 'WHEN_INVALID'
  | 'WHEN_UNCOVERED'
  | 'EXPRESSION_INVALID'
  | 'EXPRESSION_UNKNOWN_VARIABLE'
  | 'EXPRESSION_TYPE'
  | 'EXPRESSION_UNKNOWN_RESULT'
  | 'DEFAULT_MISSING'
  | 'LOOP_WITHOUT_LIMIT'
  | 'NEED_MISSING'
  | 'END_NEED_MISSING'
  | 'INVALID_SETTING';

export interface FlowProblem {
  readonly code: FlowProblemCode;
  readonly elementId: string | null;
  readonly tag: string | null;
}

export interface FlowRules {
  readonly blocks: ReadonlyMap<string, BlockDto>;
  readonly roleKeys: ReadonlySet<string>;
  readonly startGives: readonly string[];
  readonly endNeeds: readonly string[];
}

export const CONTROL_BLOCKS = ['branch', 'rounds', 'stop', 'done', 'wait'] as const;

const MAX_INTEGER = 2_147_483_647;

type OutgoingMap = ReadonlyMap<string, readonly FlowEdge[]>;

const makeProblem = (code: FlowProblemCode, elementId: string | null = null, tag: string | null = null): FlowProblem => ({
  code,
  elementId,
  tag,
});

const isWaitElement = (node: FlowNode): boolean => node.kind === 'wait' || node.kind === 'waitBoundary';

const flowNodes = (graph: FlowGraph): readonly FlowNode[] =>
  graph.nodes.filter((node) => node.kind !== 'note' && !isWaitElement(node));

const outgoingMap = (graph: FlowGraph): Map<string, FlowEdge[]> => {
  const outgoing = new Map<string, FlowEdge[]>();
  for (const edge of graph.edges) {
    const source = graph.nodes.find((node) => node.id === edge.source);
    const target = graph.nodes.find((node) => node.id === edge.target);
    if (!source || !target || isWaitElement(source) || isWaitElement(target)) continue;
    const edges = outgoing.get(edge.source) ?? [];
    edges.push(edge);
    outgoing.set(edge.source, edges);
  }
  return outgoing;
};

const incomingEdges = (graph: FlowGraph, nodeId: string): readonly FlowEdge[] =>
  graph.edges.filter((edge) => edge.target === nodeId);

const checkStartCount = (graph: FlowGraph): FlowProblem[] => {
  const startNodes = graph.nodes.filter((node) => node.kind === 'start');
  return startNodes.length === 1 ? [] : [makeProblem('START_COUNT')];
};

const checkSupportedNodes = (graph: FlowGraph): FlowProblem[] =>
  graph.nodes.filter((node) => node.kind === 'unsupported').map((node) => makeProblem('UNSUPPORTED', node.id));

export function isValidRetryDelays(value: string): boolean {
  return value.split(',').every((part) => {
    const delay = part.trim();
    if (!/^[+-]?\d+$/.test(delay)) return false;
    const number = Number(delay);
    return number >= 1 && number <= MAX_INTEGER;
  });
}

export function isValidWaitMinutes(value: number): boolean {
  return Number.isInteger(value) && value >= 1 && value <= MAX_INTEGER;
}

const checkWaitConfiguration = (graph: FlowGraph, rules: FlowRules): FlowProblem[] => {
  const problems: FlowProblem[] = [];
  const waits = graph.nodes.filter((node) => node.kind === 'wait');
  if (waits.length > 1) waits.forEach((wait) => problems.push(makeProblem('INVALID_SETTING', wait.id)));

  for (const wait of waits) {
    const outgoing = graph.edges.filter((edge) => edge.source === wait.id);
    const invalidIncoming = incomingEdges(graph, wait.id).some((edge) =>
      graph.nodes.find((node) => node.id === edge.source)?.kind !== 'waitBoundary');
    const invalidOutgoing = outgoing.length > 1 || outgoing.some((edge) => {
      const target = graph.nodes.find((node) => node.id === edge.target);
      return target?.kind !== 'end' || (target.block !== 'done' && target.block !== 'stop');
    });
    if (invalidIncoming || invalidOutgoing) problems.push(makeProblem('INVALID_SETTING', wait.id));
    if (wait.maxWaitMinutes != null && !isValidWaitMinutes(wait.maxWaitMinutes)) {
      problems.push(makeProblem('INVALID_SETTING', wait.id));
    }
  }

  for (const boundary of graph.nodes.filter((node) => node.kind === 'waitBoundary')) {
    const attached = graph.nodes.find((node) => node.id === boundary.attachedToRef);
    const attachedBlock = attached?.block === null || attached?.block === undefined
      ? undefined
      : rules.blocks.get(attached.block);
    const aiTask = attached?.kind === 'task' && attachedBlock?.usesAi === true;
    const outgoing = graph.edges.filter((edge) => edge.source === boundary.id);
    const pointsToWait = outgoing.length === 1 &&
      graph.nodes.find((node) => node.id === outgoing[0]?.target)?.kind === 'wait';
    if (!aiTask || !pointsToWait || waits.length !== 1) {
      problems.push(makeProblem('INVALID_SETTING', boundary.id));
    }
  }

  for (const node of graph.nodes) {
    if (node.retryDelays == null) continue;
    const block = node.block === null ? undefined : rules.blocks.get(node.block);
    if (node.kind !== 'task' || block?.usesAi !== true || !isValidRetryDelays(node.retryDelays)) {
      problems.push(makeProblem('INVALID_SETTING', node.id));
    }
  }
  return problems;
};

const checkBlocksAndRoles = (graph: FlowGraph, rules: FlowRules): FlowProblem[] => {
  const problems: FlowProblem[] = [];
  for (const node of graph.nodes) {
    const needsBlock = node.kind === 'task' || node.kind === 'userTask' || node.kind === 'end';
    if (needsBlock && node.block === null) {
      problems.push(makeProblem('NO_BLOCK', node.id));
    } else if (node.block !== null && !CONTROL_BLOCKS.includes(node.block as (typeof CONTROL_BLOCKS)[number]) && !rules.blocks.has(node.block)) {
      problems.push(makeProblem('UNKNOWN_BLOCK', node.id));
    }
    if (node.modelRole !== null && !rules.roleKeys.has(node.modelRole)) {
      problems.push(makeProblem('UNKNOWN_ROLE', node.id));
    }
  }
  return problems;
};

const reachableNodeIds = (graph: FlowGraph, outgoing: OutgoingMap): Set<string> => {
  const starts = graph.nodes.filter((node) => node.kind === 'start');
  const reachable = new Set<string>();
  const pending = starts.map((node) => node.id);
  while (pending.length > 0) {
    const currentId = pending.pop();
    if (currentId === undefined || reachable.has(currentId)) continue;
    reachable.add(currentId);
    for (const edge of outgoing.get(currentId) ?? []) pending.push(edge.target);
  }
  for (const edge of graph.edges) {
    if (graph.nodes.find((node) => node.id === edge.source)?.kind === 'wait') reachable.add(edge.target);
  }
  return reachable;
};

const checkReachability = (graph: FlowGraph, outgoing: OutgoingMap): FlowProblem[] => {
  const reachable = reachableNodeIds(graph, outgoing);
  return flowNodes(graph)
    .filter((node) => !reachable.has(node.id))
    .map((node) => makeProblem('UNREACHABLE', node.id));
};

const checkOutgoingCounts = (graph: FlowGraph, outgoing: OutgoingMap): FlowProblem[] => {
  const problems: FlowProblem[] = [];
  for (const node of flowNodes(graph)) {
    const edges = outgoing.get(node.id) ?? [];
    if (node.kind !== 'end' && edges.length === 0) problems.push(makeProblem('NO_OUTGOING', node.id));
    if (node.kind !== 'gateway' && edges.length > 1) problems.push(makeProblem('MANY_OUTGOING', node.id));
  }
  return problems;
};

const isBranch = (node: FlowNode): boolean => node.kind === 'gateway' && (node.block === null || node.block === 'branch');
const isRounds = (node: FlowNode): boolean => node.kind === 'gateway' && node.block === 'rounds';

const checkBranchRequired = (graph: FlowGraph, outgoing: OutgoingMap, rules: FlowRules): FlowProblem[] => {
  const problems: FlowProblem[] = [];
  for (const node of graph.nodes) {
    if (node.kind !== 'task' && node.kind !== 'userTask') continue;
    const block = node.block === null ? undefined : rules.blocks.get(node.block);
    if (!block || block.outcomes.length === 0) continue;
    const edges = outgoing.get(node.id) ?? [];
    const targetIds = edges.map((edge) => edge.target);
    const hasBranch = targetIds.some((targetId) => graph.nodes.some((candidate) => candidate.id === targetId && isBranch(candidate)));
    if (!hasBranch) problems.push(makeProblem('BRANCH_REQUIRED', node.id));
  }
  return problems;
};

const expectedOutcomes = (graph: FlowGraph, node: FlowNode, rules: FlowRules): { keys: Set<string>; allowBlocked: boolean } => {
  if (isRounds(node)) return { keys: new Set(['retry', 'over']), allowBlocked: false };
  const sources = incomingEdges(graph, node.id);
  if (sources.length !== 1) return { keys: new Set(), allowBlocked: false };
  const source = graph.nodes.find((candidate) => candidate.id === sources[0]?.source);
  if (!source || (source.kind !== 'task' && source.kind !== 'userTask')) return { keys: new Set(), allowBlocked: false };
  const block = source.block === null ? undefined : rules.blocks.get(source.block);
  return {
    keys: new Set(block?.outcomes.length ? block.outcomes.map((outcome) => outcome.key) : ['done']),
    allowBlocked: block?.usesAi ?? false,
  };
};

const checkBranchSource = (graph: FlowGraph): FlowProblem[] => graph.nodes
  .filter(isBranch)
  .filter((node) => {
    const sources = incomingEdges(graph, node.id);
    if (sources.length !== 1) return true;
    const source = graph.nodes.find((candidate) => candidate.id === sources[0]?.source);
    return source?.kind !== 'task' && source?.kind !== 'userTask';
  })
  .map((node) => makeProblem('BRANCH_SOURCE', node.id));

const checkBranchConditions = (graph: FlowGraph, outgoing: OutgoingMap, rules: FlowRules): FlowProblem[] => {
  const problems: FlowProblem[] = [];
  for (const node of graph.nodes.filter((candidate) => isBranch(candidate) || isRounds(candidate))) {
    const edges = outgoing.get(node.id) ?? [];
    if (isBranch(node) && usesExpressionRouting(edges)) {
      const defaults = edges.filter((edge) => edge.isDefault);
      const invalidDefaults = defaults.length === 0 ? edges.slice(0, 1) : defaults.length > 1 ? defaults : [];
      invalidDefaults.forEach((edge) => problems.push(makeProblem('DEFAULT_MISSING', edge.id)));
      const results = new Set(possibleResults(sourceBlockOf(graph, node, rules)));
      for (const edge of edges) {
        if (edge.when !== null || (edge.order !== null && edge.order < 0) ||
          (edge.isDefault ? edge.condition !== null && edge.condition.trim() !== '' : !edge.condition?.trim())) {
          problems.push(makeProblem('EXPRESSION_INVALID', edge.id));
          continue;
        }
        if (edge.isDefault) continue;
        const parsed = parseExpression(edge.condition ?? '');
        if (parsed.error !== null) problems.push(makeProblem(parsed.error, edge.id));
        for (const result of parsed.expression?.comparedResults ?? []) {
          if (!results.has(result)) problems.push(makeProblem('EXPRESSION_UNKNOWN_RESULT', edge.id, result));
        }
      }
      continue;
    }
    const expected = expectedOutcomes(graph, node, rules);
    const seen = new Set<string>();
    for (const edge of edges) {
      if (edge.when === null || edge.when.trim() === '') {
        problems.push(makeProblem('WHEN_MISSING', node.id));
        continue;
      }
      if (seen.has(edge.when)) problems.push(makeProblem('WHEN_DUPLICATE', node.id));
      seen.add(edge.when);
      if (!expected.keys.has(edge.when) && !(edge.when === 'blocked' && expected.allowBlocked)) {
        problems.push(makeProblem('WHEN_INVALID', node.id));
      }
    }
    for (const key of expected.keys) {
      if (!seen.has(key)) problems.push(makeProblem('WHEN_UNCOVERED', node.id));
    }
  }
  return problems;
};

const usesExpressionRouting = (edges: readonly FlowEdge[]): boolean =>
  edges.some((edge) => edge.condition !== null || edge.isDefault);

const checkLoops = (graph: FlowGraph): FlowProblem[] => {
  const roundIds = new Set(graph.nodes.filter(isRounds).map((node) => node.id));
  const remaining = flowNodes(graph);
  const remainingIds = new Set(remaining.map((node) => node.id));
  const visiting = new Set<string>();
  const visited = new Set<string>();
  const hasCycle = (nodeId: string): boolean => {
    if (visiting.has(nodeId)) return true;
    if (visited.has(nodeId)) return false;
    visiting.add(nodeId);
    for (const edge of graph.edges) {
      if (roundIds.has(edge.source) && edge.when === 'retry') continue;
      if (edge.source === nodeId && remainingIds.has(edge.target) && hasCycle(edge.target)) return true;
    }
    visiting.delete(nodeId);
    visited.add(nodeId);
    return false;
  };
  return remaining.some((node) => hasCycle(node.id)) ? [makeProblem('LOOP_WITHOUT_LIMIT')] : [];
};

const allDataTags = (rules: FlowRules): Set<string> => {
  const tags = new Set(rules.startGives);
  for (const key of rules.endNeeds) tags.add(key);
  for (const block of rules.blocks.values()) {
    for (const item of [...block.needs, ...block.gives]) tags.add(item.key);
    for (const key of block.revokes) tags.add(key);
    for (const outcome of block.outcomes) for (const item of outcome.gives) tags.add(item.key);
  }
  return tags;
};

const intersect = (sets: readonly ReadonlySet<string>[]): Set<string> => {
  if (sets.length === 0) return new Set();
  const [first, ...rest] = sets;
  return new Set([...(first ?? [])].filter((key) => rest.every((set) => set.has(key))));
};

const transferNode = (node: FlowNode, input: ReadonlySet<string>, rules: FlowRules): Set<string> => {
  const output = new Set(input);
  const block = node.block === null ? undefined : rules.blocks.get(node.block);
  for (const key of block?.revokes ?? []) output.delete(key);
  for (const tag of block?.gives ?? []) output.add(tag.key);
  return output;
};

/** Khối đứng ngay trước ô rẽ nhánh; không xác định được nếu ô có không đúng một dây vào. */
const sourceBlockOf = (graph: FlowGraph, branch: FlowNode, rules: FlowRules): BlockDto | undefined => {
  const incoming = incomingEdges(graph, branch.id);
  const source = incoming.length === 1 ? graph.nodes.find((node) => node.id === incoming[0]?.source) : undefined;
  return source?.block ? rules.blocks.get(source.block) : undefined;
};

/** Các giá trị `result` có thể tới ô rẽ nhánh. */
const possibleResults = (block: BlockDto | undefined): readonly string[] => [
  'blocked',
  'unusable',
  ...(block?.outcomes.length ? block.outcomes.map((outcome) => outcome.key) : ['done']),
];

const parsedCondition = (edge: FlowEdge) =>
  edge.condition === null ? null : parseExpression(edge.condition).expression;

/**
 * Kết quả nào có thể đi qua dây này. "unusable" không bao giờ tới ô rẽ nhánh, "blocked" chỉ tới khi có dây
 * nêu tên nó, còn đường "Còn lại" nhận những gì không dây nào khác chắc chắn lấy.
 */
const resultsOnEdge = (
  edge: FlowEdge,
  siblings: readonly FlowEdge[],
  block: BlockDto | undefined,
): readonly string[] => {
  if (edge.when !== null) return [edge.when];
  const handlesBlocked = siblings.some((sibling) =>
    sibling.when === 'blocked' || (parsedCondition(sibling)?.comparedResults.includes('blocked') ?? false));
  const results = possibleResults(block).filter(
    (result) => result !== 'unusable' && (result !== 'blocked' || handlesBlocked),
  );
  if (edge.isDefault) {
    const taken = siblings.filter((sibling) => !sibling.isDefault).map(parsedCondition);
    return results.filter((result) => !taken.some((expression) => expression?.mustMatch(result)));
  }
  const expression = parsedCondition(edge);
  return expression === null ? results : results.filter((result) => expression.mayMatch(result));
};

const transferEdge = (
  graph: FlowGraph,
  edge: FlowEdge,
  source: FlowNode | undefined,
  output: ReadonlySet<string>,
  rules: FlowRules,
): Set<string> => {
  const result = new Set(output);
  if (!source || !isBranch(source)) return result;
  const block = sourceBlockOf(graph, source, rules);
  if (!block) return result;
  // Chỉ dữ liệu mà mọi kết quả đi qua dây này đều cho mới được coi là chắc chắn có.
  const siblings = graph.edges.filter((item) => item.source === source.id);
  const given = resultsOnEdge(edge, siblings, block).map(
    (key) => new Set(block.outcomes.find((outcome) => outcome.key === key)?.gives.map((tag) => tag.key)),
  );
  if (given.length > 0) for (const key of intersect(given)) result.add(key);
  return result;
};

const checkNeeds = (graph: FlowGraph, rules: FlowRules, outgoing: OutgoingMap): FlowProblem[] => {
  const nodes = flowNodes(graph);
  const nodeById = new Map(nodes.map((node) => [node.id, node]));
  const reachable = reachableNodeIds(graph, outgoing);
  const universe = allDataTags(rules);
  const inStates = new Map<string, Set<string>>();
  for (const node of nodes) inStates.set(node.id, node.kind === 'start' ? new Set(rules.startGives) : new Set(universe));

  let changed = true;
  while (changed) {
    changed = false;
    for (const node of nodes) {
      if (!reachable.has(node.id) || node.kind === 'start') continue;
      const predecessors = incomingEdges(graph, node.id)
        .filter((edge) => reachable.has(edge.source))
        .map((edge) => {
          const sourceNode = nodeById.get(edge.source);
          const sourceOutput = transferNode(sourceNode ?? node, inStates.get(edge.source) ?? new Set(), rules);
          return transferEdge(graph, edge, sourceNode, sourceOutput, rules);
        });
      if (predecessors.length === 0) continue;
      const nextState = intersect(predecessors);
      const previousState = inStates.get(node.id) ?? new Set();
      if (nextState.size !== previousState.size || [...nextState].some((key) => !previousState.has(key))) {
        inStates.set(node.id, nextState);
        changed = true;
      }
    }
  }

  const problems: FlowProblem[] = [];
  for (const node of nodes) {
    if (!reachable.has(node.id)) continue;
    const available = inStates.get(node.id) ?? new Set<string>();
    const block = node.block === null ? undefined : rules.blocks.get(node.block);
    for (const required of block?.needs ?? []) {
      if (!available.has(required.key)) problems.push(makeProblem('NEED_MISSING', node.id, required.key));
    }
    if (node.kind === 'end' && node.block === 'done') {
      for (const key of rules.endNeeds) {
        if (!available.has(key)) problems.push(makeProblem('END_NEED_MISSING', node.id, key));
      }
    }
  }
  return problems;
};

export function checkFlow(graph: FlowGraph, rules: FlowRules): readonly FlowProblem[] {
  const outgoing = outgoingMap(graph);
  const problems = [
    ...checkStartCount(graph),
    ...checkSupportedNodes(graph),
    ...checkWaitConfiguration(graph, rules),
    ...checkBlocksAndRoles(graph, rules),
    ...checkReachability(graph, outgoing),
    ...checkOutgoingCounts(graph, outgoing),
    ...checkBranchRequired(graph, outgoing, rules),
    ...checkBranchSource(graph),
    ...checkBranchConditions(graph, outgoing, rules),
    ...checkLoops(graph),
    ...checkNeeds(graph, rules, outgoing),
  ];
  const uniqueProblems = new Map<string, FlowProblem>();
  for (const problem of problems) {
    const key = JSON.stringify([problem.code, problem.elementId, problem.tag]);
    if (!uniqueProblems.has(key)) uniqueProblems.set(key, problem);
  }
  return [...uniqueProblems.values()];
}
