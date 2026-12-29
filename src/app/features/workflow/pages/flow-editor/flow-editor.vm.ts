import type { AppLanguage } from '@core/i18n/i18n.service';
import workflowTranslations from '@core/i18n/features/workflow.i18n.json';
import type { FlowEdge, FlowGraph } from '../../../../shared/ui/patterns/bpmn-editor/bpmn-editor.models';
import type { FlowProblem } from '../../models/flow-check';
import type { BlockDto, ModelRoleDto, WorkflowFieldErrorDto } from '../../models/workflow.dto';
import type { NewFlowNode } from '../../../../shared/ui/patterns/bpmn-editor/bpmn-editor.models';

export interface PaletteEntryVm {
  readonly block: string;
  readonly kind: NewFlowNode['kind'];
  readonly name: string;
  readonly description: string;
  readonly group: string;
  readonly icon: string;
  readonly disabled: boolean;
}

export interface BlockGroupVm {
  readonly name: string;
  readonly entries: readonly PaletteEntryVm[];
}

export interface ProblemLineVm {
  readonly key: string;
  readonly params: { readonly name: string; readonly item: string };
  readonly elementId: string | null;
  readonly message?: string;
}

export interface NodeRouteRowVm {
  readonly edgeId: string;
  readonly condition: string | null;
  readonly targetName: string;
  readonly isDefault: boolean;
  readonly order: number;
  readonly legacyWhen: string | null;
  readonly errorMessage: string | null;
}

export interface NodeRoutesVm {
  readonly branch: boolean;
  readonly rows: readonly NodeRouteRowVm[];
  readonly preset: readonly { readonly edgeId: string; readonly condition: string | null; readonly isDefault: boolean }[];
  readonly roundsGateId: string | null;
  readonly roundsValue: number | null;
}

export interface NodePanelVm {
  readonly node: FlowGraph['nodes'][number];
  readonly block: BlockDto | null;
  readonly outputTags: BlockDto['gives'];
  readonly selectedEntry: PaletteEntryVm | null;
  readonly missingBlock: boolean;
  readonly choices: readonly PaletteEntryVm[];
  readonly roles: readonly ModelRoleDto[];
  readonly fallbackRole: string | null;
  readonly waitNodeId: string | null;
  readonly maxWaitMinutes: number | null;
  readonly routes: NodeRoutesVm | null;
}

export interface EdgePanelVm {
  readonly edgeId: string;
  readonly fromName: string;
  readonly targetName: string;
  readonly condition: string | null;
  readonly isDefault: boolean;
  readonly order: number;
  readonly expression: boolean;
  readonly errorMessage: string | null;
}

const CONTROL_ENTRIES: readonly { readonly block: string; readonly kind: NewFlowNode['kind']; readonly label: string; readonly description: string; readonly icon: string }[] = [
  { block: 'branch', kind: 'gateway', label: 'workflow.palette.control.branch', description: 'workflow.palette.control.branchDescription', icon: 'pi pi-share-alt' },
  { block: 'rounds', kind: 'gateway', label: 'workflow.palette.control.rounds', description: 'workflow.palette.control.roundsDescription', icon: 'pi pi-sync' },
  { block: 'wait', kind: 'wait', label: 'workflow.palette.control.wait', description: 'workflow.palette.control.waitDescription', icon: 'pi pi-clock' },
  { block: 'stop', kind: 'end', label: 'workflow.palette.control.stop', description: 'workflow.palette.control.stopDescription', icon: 'pi pi-stop-circle' },
  { block: 'done', kind: 'end', label: 'workflow.palette.control.done', description: 'workflow.palette.control.doneDescription', icon: 'pi pi-check-circle' },
];

type WorkflowTranslationKey = keyof typeof workflowTranslations.vi;

const CONTROL_NAME_KEYS: Readonly<Record<string, WorkflowTranslationKey>> = {
  branch: 'workflow.palette.control.branch',
  rounds: 'workflow.palette.control.rounds',
  wait: 'workflow.palette.control.wait',
  stop: 'workflow.palette.control.stop',
  done: 'workflow.palette.control.done',
};

const CONTROL_GROUP_KEY = 'workflow.palette.group.control';
const PROBLEM_CODES = new Set([
  'START_COUNT', 'UNSUPPORTED', 'NO_BLOCK', 'UNKNOWN_BLOCK', 'UNKNOWN_ROLE', 'UNREACHABLE',
  'NO_OUTGOING', 'MANY_OUTGOING', 'BRANCH_REQUIRED', 'BRANCH_SOURCE', 'WHEN_MISSING',
  'WHEN_DUPLICATE', 'WHEN_INVALID', 'WHEN_UNCOVERED', 'LOOP_WITHOUT_LIMIT', 'NEED_MISSING',
  'END_NEED_MISSING', 'INVALID_SETTING', 'EXPRESSION_INVALID', 'EXPRESSION_UNKNOWN_VARIABLE',
  'EXPRESSION_TYPE', 'EXPRESSION_UNKNOWN_RESULT', 'DEFAULT_MISSING',
]);
const EXPRESSION_PROBLEM_CODES = new Set([
  'EXPRESSION_INVALID',
  'EXPRESSION_UNKNOWN_VARIABLE',
  'EXPRESSION_TYPE',
  'EXPRESSION_UNKNOWN_RESULT',
  'DEFAULT_MISSING',
]);

const translatedName = (key: WorkflowTranslationKey, lang: AppLanguage): string => workflowTranslations[lang][key];

function problemCodeKey(code: FlowProblem['code']): string {
  const [first, ...rest] = code.toLowerCase().split('_');
  return `${first ?? 'unknown'}${rest.map((part) => part[0]?.toUpperCase() + part.slice(1)).join('')}`;
}

export function plainText(text: string): string {
  return text.normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/đ/gi, 'd').toLowerCase();
}

export function toPaletteEntries(
  blocks: readonly BlockDto[],
  lang: AppLanguage,
  translate: (key: string) => string,
  waitExists = false,
): readonly PaletteEntryVm[] {
  const icons: Readonly<Record<string, string>> = {
    translate: 'pi pi-language',
    qa: 'pi pi-check-circle',
    fix: 'pi pi-pencil',
    context: 'pi pi-book',
    summary: 'pi pi-list',
    relations: 'pi pi-users',
    events: 'pi pi-flag',
  };
  const serviceEntries = blocks.filter((block) => block.kind !== 'human').map((block): PaletteEntryVm => ({
    block: block.key,
    kind: block.kind === 'human' ? 'userTask' : 'task',
    name: block.name[lang],
    description: block.description[lang],
    group: translate('workflow.palette.group.ai'),
    icon: icons[block.key] ?? 'pi pi-cog',
    disabled: false,
  }));
  const controls = CONTROL_ENTRIES.map((entry): PaletteEntryVm => ({
    block: entry.block,
    kind: entry.kind,
    name: translate(entry.label),
    description: translate(entry.description),
    group: translate(CONTROL_GROUP_KEY),
    icon: entry.icon,
    disabled: entry.block === 'wait' && waitExists,
  }));
  return [...serviceEntries, ...controls];
}

export function groupBlocks(entries: readonly PaletteEntryVm[], query: string): readonly BlockGroupVm[] {
  const normalizedQuery = plainText(query.trim());
  const groups = new Map<string, PaletteEntryVm[]>();
  for (const entry of entries) {
    const searchableText = plainText(`${entry.block} ${entry.name} ${entry.description} ${entry.group}`);
    if (normalizedQuery && !searchableText.includes(normalizedQuery)) continue;
    const groupedEntries = groups.get(entry.group) ?? [];
    groupedEntries.push(entry);
    groups.set(entry.group, groupedEntries);
  }
  return Array.from(groups, ([name, groupedEntries]) => ({ name, entries: groupedEntries }));
}

export function orderRoles(
  roles: readonly ModelRoleDto[],
  selected: string | null,
  fallback: string | null,
): readonly ModelRoleDto[] {
  return roles
    .map((role, index) => ({ role, index }))
    .sort((left, right) => {
      const priority = (key: string): number => key === selected ? 0 : key === fallback ? 1 : 2;
      return priority(left.role.key) - priority(right.role.key) || left.index - right.index;
    })
    .map(({ role }) => role);
}

function displayNodeName(node: FlowGraph['nodes'][number], entries: readonly PaletteEntryVm[]): string {
  if (node.name.trim()) return node.name;
  return entries.find((entry) => entry.block === node.block)?.name ?? node.block ?? node.id;
}

export function toNodePanelVm(
  nodeId: string,
  graph: FlowGraph,
  blocks: readonly BlockDto[],
  roles: readonly ModelRoleDto[],
  lang: AppLanguage,
  translate: (key: string) => string,
  edgeErrors: ReadonlyMap<string, string> = new Map(),
): NodePanelVm | null {
  const node = graph.nodes.find((candidate) => candidate.id === nodeId);
  if (!node) return null;
  const entries = toPaletteEntries(blocks, lang, translate);
  const block = blocks.find((candidate) => candidate.key === node.block) ?? null;
  const knownEntry = entries.find((entry) => entry.block === node.block);
  const selectedEntry = node.block === null ? null : knownEntry ?? {
    block: node.block,
    kind: node.kind === 'gateway' || node.kind === 'end' || node.kind === 'userTask' ? node.kind : 'task',
    name: node.block,
    description: '',
    group: '',
    icon: 'pi pi-cog',
    disabled: false,
  };
  const isBranchNode = node.kind === 'gateway' && (node.block === null || node.block === 'branch');
  const outgoingEdges = graph.edges.filter((edge) => edge.source === nodeId);
  const isLegacyBranch = isBranchNode && outgoingEdges.length > 0 && outgoingEdges.every((edge) =>
    edge.when !== null && edge.condition === null && !edge.isDefault);
  const legacyFallbackId = isLegacyBranch
    ? outgoingEdges.find((edge) => edge.when === 'fail')?.id ?? outgoingEdges.at(-1)?.id
    : undefined;
  const isRoundsNode = node.kind === 'gateway' && node.block === 'rounds';
  const orderedEdges = isBranchNode || isRoundsNode
    ? outgoingEdges.slice().sort((left, right) => (left.order ?? graph.edges.indexOf(left)) - (right.order ?? graph.edges.indexOf(right)))
    : [];
  const rows = orderedEdges.map((edge, index) => {
      const target = graph.nodes.find((candidate) => candidate.id === edge.target);
      const isDefault = isBranchNode && (edge.isDefault || edge.id === legacyFallbackId);
      return {
        edgeId: edge.id,
        condition: isBranchNode
          ? isDefault ? null : edge.condition ?? (edge.when === null ? null : `result == ${JSON.stringify(edge.when)}`)
          : edge.when,
        targetName: target ? displayNodeName(target, entries) : edge.target,
        isDefault,
        order: edge.order ?? index + 1,
        legacyWhen: edge.when,
        errorMessage: edgeErrors.get(edge.id) ?? null,
      };
    });
  const waitNode = graph.nodes.find((candidate) => candidate.kind === 'wait');
  const preset = branchPreset(graph, nodeId, orderedEdges, blocks, legacyFallbackId);

  return {
    node,
    block,
    outputTags: block ? [...new Map(
      [...block.gives, ...block.outcomes.flatMap((outcome) => outcome.gives)].map((tag) => [tag.key, tag]),
    ).values()] : [],
    selectedEntry,
    missingBlock: node.block !== null && knownEntry === undefined && block === null,
    choices: entries,
    roles,
    fallbackRole: block?.defaultModelRole ?? null,
    waitNodeId: waitNode?.id ?? null,
    maxWaitMinutes: waitNode?.maxWaitMinutes ?? null,
    routes: isBranchNode || isRoundsNode ? {
      branch: isBranchNode,
      rows,
      preset,
      roundsGateId: isRoundsNode ? node.id : null,
      roundsValue: isRoundsNode ? node.maxRounds : null,
    } : null,
  };
}

function branchPreset(
  graph: FlowGraph,
  gatewayId: string,
  edges: readonly FlowEdge[],
  blocks: readonly BlockDto[],
  legacyFallbackId: string | undefined,
): NodeRoutesVm['preset'] {
  if (edges.length === 0) return [];
  const sourceEdge = graph.edges.find((edge) => edge.target === gatewayId);
  const source = graph.nodes.find((node) => node.id === sourceEdge?.source);
  const block = source?.block ? blocks.find((candidate) => candidate.key === source.block) : undefined;
  const outcomes = block?.outcomes.length ? block.outcomes.map((outcome) => outcome.key) : ['done'];
  if (block?.usesAi) outcomes.push('blocked');
  const defaultOutcome = outcomes.includes('fail') ? 'fail' : outcomes.at(-1);
  const defaultId = edges.find((edge) => edge.isDefault)?.id
    ?? legacyFallbackId
    ?? edges.find((edge) => edge.when === defaultOutcome)?.id
    ?? (defaultOutcome ? edges[outcomes.indexOf(defaultOutcome)]?.id : undefined)
    ?? edges.at(-1)?.id;
  let outcomeIndex = 0;
  return edges.map((edge) => {
    if (edge.id === defaultId) return { edgeId: edge.id, condition: null, isDefault: true };
    const outcome = outcomes.includes(edge.when ?? '') ? edge.when : outcomes[outcomeIndex];
    outcomeIndex += 1;
    return {
      edgeId: edge.id,
      condition: `result == ${JSON.stringify(outcome ?? 'done')}`,
      isDefault: false,
    };
  });
}

export function toValidationErrorLines(
  errors: readonly Pick<WorkflowFieldErrorDto, 'field' | 'code' | 'message'>[],
  graph: FlowGraph | null,
  blocks: readonly BlockDto[],
  lang: AppLanguage,
): readonly ProblemLineVm[] {
  const blocksByKey = new Map(blocks.map((block) => [block.key, block]));
  return errors.map((error) => {
    const edge = graph?.edges.find((candidate) => candidate.id === error.field);
    const node = graph?.nodes.find((candidate) => candidate.id === (edge?.target ?? error.field ?? ''));
    const isExpressionProblem = EXPRESSION_PROBLEM_CODES.has(error.code);
    return {
      key: isExpressionProblem ? `workflow.check.problem.${problemCodeKey(error.code as FlowProblem['code'])}` : '',
      params: { name: nodeName(node, blocksByKey, lang), item: '' },
      elementId: error.field,
      ...(isExpressionProblem ? {} : { message: error.message }),
    };
  });
}

export function toEdgePanelVm(
  edgeId: string,
  graph: FlowGraph,
  blocks: readonly BlockDto[],
  lang: AppLanguage,
  translate: (key: string) => string,
  edgeError: string | null = null,
): EdgePanelVm | null {
  const edge = graph.edges.find((candidate) => candidate.id === edgeId);
  const source = graph.nodes.find((node) => node.id === edge?.source);
  const target = graph.nodes.find((node) => node.id === edge?.target);
  if (!edge || !source || !target) return null;
  const entries = toPaletteEntries(blocks, lang, translate);
  const outgoing = graph.edges.filter((candidate) => candidate.source === source.id);
  const isLegacyBranch = source.block === 'branch' && outgoing.length > 0 && outgoing.every((candidate) =>
    candidate.when !== null && candidate.condition === null && !candidate.isDefault);
  const fallbackId = isLegacyBranch
    ? outgoing.find((candidate) => candidate.when === 'fail')?.id ?? outgoing.at(-1)?.id
    : undefined;
  const isDefault = edge.isDefault || edge.id === fallbackId;

  return {
    edgeId,
    fromName: displayNodeName(source, entries),
    targetName: displayNodeName(target, entries),
    condition: isDefault ? null : edge.condition ?? (edge.when === null ? null : `result == ${JSON.stringify(edge.when)}`),
    isDefault,
    order: edge.order ?? Math.max(1, outgoing.indexOf(edge) + 1),
    expression: source.kind === 'gateway' && (source.block === null || source.block === 'branch'),
    errorMessage: edgeError,
  };
}

export function problemLineText(line: ProblemLineVm, translate: (key: string) => string): string {
  if (line.message !== undefined) return line.message;
  const translateParameter = (value: string): string => value.startsWith('workflow.') ? translate(value) : value;
  return translate(line.key)
    .replaceAll('{name}', translateParameter(line.params.name))
    .replaceAll('{item}', translateParameter(line.params.item));
}

function nodeName(node: FlowGraph['nodes'][number] | undefined, blocks: ReadonlyMap<string, BlockDto>, lang: AppLanguage): string {
  const diagramName = node?.name.trim();
  if (diagramName) return diagramName;
  if (node?.block) {
    const block = blocks.get(node.block);
    if (block) return block.name[lang];
    const controlNameKey = CONTROL_NAME_KEYS[node.block];
    if (controlNameKey) return translatedName(controlNameKey, lang);
    return node.block;
  }
  return translatedName('workflow.node.block.unassigned', lang);
}

function problemItem(problem: FlowProblem, node: FlowGraph['nodes'][number] | undefined, blocks: ReadonlyMap<string, BlockDto>, lang: AppLanguage): string {
  if (problem.tag) {
    for (const block of blocks.values()) {
      const tags = [...block.needs, ...block.gives, ...block.outcomes.flatMap((outcome) => outcome.gives)];
      const tag = tags.find((candidate) => candidate.key === problem.tag);
      if (tag) return tag.label[lang];
    }
    return problem.tag;
  }
  if (problem.code === 'UNKNOWN_ROLE' && node?.modelRole) return node.modelRole;
  if (node?.block) {
    const block = blocks.get(node.block);
    const controlNameKey = CONTROL_NAME_KEYS[node.block];
    return block?.name[lang] ?? (controlNameKey ? translatedName(controlNameKey, lang) : node.block);
  }
  return nodeName(node, blocks, lang);
}

export function toProblemLines(
  problems: readonly FlowProblem[],
  graph: FlowGraph,
  blocks: readonly BlockDto[],
  lang: AppLanguage,
): readonly ProblemLineVm[] {
  const blocksByKey = new Map(blocks.map((block) => [block.key, block]));
  return problems.map((problem) => {
    const edge = problem.elementId === null ? undefined : graph.edges.find((candidate) => candidate.id === problem.elementId);
    const node = edge
      ? graph.nodes.find((candidate) => candidate.id === edge.target)
      : problem.elementId === null ? undefined : graph.nodes.find((candidate) => candidate.id === problem.elementId);
    return {
      key: `workflow.check.problem.${PROBLEM_CODES.has(problem.code) ? problemCodeKey(problem.code) : 'unknown'}`,
      params: {
        name: nodeName(node, blocksByKey, lang),
        item: problemItem(problem, node, blocksByKey, lang),
      },
      elementId: problem.elementId,
    };
  });
}
