import type { AppLanguage } from '@core/i18n/i18n.service';
import workflowTranslations from '@core/i18n/features/workflow.i18n.json';
import type { SelectOption } from '@shared/ui/primitives/select/select';
import type { FlowGraph } from '../../../../shared/ui/patterns/bpmn-editor/bpmn-editor.models';
import type { FlowProblem } from '../../models/flow-check';
import type { FlowRules } from '../../models/flow-check';
import { conditionsFor, routesFrom } from '../../models/flow-routes';
import type { BlockDto, ModelRoleDto, WorkflowFieldErrorDto } from '../../models/workflow.dto';
import type { NewFlowNode } from '../../../../shared/ui/patterns/bpmn-editor/bpmn-editor.models';

export interface PaletteEntryVm {
  readonly block: string;
  readonly kind: NewFlowNode['kind'];
  readonly name: string;
  readonly description: string;
  readonly group: string;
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
  readonly targetId: string;
  readonly targets: SelectOption[];
}

export interface NodeRoutesVm {
  readonly kind: FlowGraph['nodes'][number]['kind'];
  readonly branched: boolean;
  readonly rows: readonly NodeRouteRowVm[];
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
  readonly routes: NodeRoutesVm | null;
}

export interface EdgePanelVm {
  readonly edgeId: string;
  readonly fromName: string;
  readonly conditions: SelectOption[];
  readonly selected: string | null;
  readonly targets: SelectOption[];
  readonly targetId: string;
}

const CONTROL_ENTRIES: readonly { readonly block: string; readonly kind: NewFlowNode['kind']; readonly label: string; readonly description: string }[] = [
  { block: 'branch', kind: 'gateway', label: 'workflow.palette.control.branch', description: 'workflow.palette.control.branchDescription' },
  { block: 'rounds', kind: 'gateway', label: 'workflow.palette.control.rounds', description: 'workflow.palette.control.roundsDescription' },
  { block: 'stop', kind: 'end', label: 'workflow.palette.control.stop', description: 'workflow.palette.control.stopDescription' },
  { block: 'done', kind: 'end', label: 'workflow.palette.control.done', description: 'workflow.palette.control.doneDescription' },
];

type WorkflowTranslationKey = keyof typeof workflowTranslations.vi;

const CONTROL_NAME_KEYS: Readonly<Record<string, WorkflowTranslationKey>> = {
  branch: 'workflow.palette.control.branch',
  rounds: 'workflow.palette.control.rounds',
  stop: 'workflow.palette.control.stop',
  done: 'workflow.palette.control.done',
};

const CONTROL_GROUP_KEY = 'workflow.palette.group.control';
const CONDITION_KEYS: Readonly<Record<string, WorkflowTranslationKey>> = {
  done: 'workflow.condition.done',
  blocked: 'workflow.condition.blocked',
  retry: 'workflow.condition.retry',
  over: 'workflow.condition.over',
};
const PROBLEM_CODES = new Set([
  'START_COUNT', 'UNSUPPORTED', 'NO_BLOCK', 'UNKNOWN_BLOCK', 'UNKNOWN_ROLE', 'UNREACHABLE',
  'NO_OUTGOING', 'MANY_OUTGOING', 'BRANCH_REQUIRED', 'BRANCH_SOURCE', 'WHEN_MISSING',
  'WHEN_DUPLICATE', 'WHEN_INVALID', 'WHEN_UNCOVERED', 'LOOP_WITHOUT_LIMIT', 'NEED_MISSING',
  'END_NEED_MISSING', 'INVALID_SETTING',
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
): readonly PaletteEntryVm[] {
  const serviceEntries = blocks.map((block): PaletteEntryVm => ({
    block: block.key,
    kind: block.kind === 'human' ? 'userTask' : 'task',
    name: block.name[lang],
    description: block.description[lang],
    group: block.group[lang],
  }));
  const controls = CONTROL_ENTRIES.map((entry): PaletteEntryVm => ({
    block: entry.block,
    kind: entry.kind,
    name: translate(entry.label),
    description: translate(entry.description),
    group: translate(CONTROL_GROUP_KEY),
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

function rulesFor(blocks: readonly BlockDto[], roles: readonly ModelRoleDto[]): FlowRules {
  return {
    blocks: new Map(blocks.map((block) => [block.key, block])),
    roleKeys: new Set(roles.map((role) => role.key)),
    startGives: [],
    endNeeds: [],
  };
}

function displayNodeName(node: FlowGraph['nodes'][number], entries: readonly PaletteEntryVm[]): string {
  if (node.name.trim()) return node.name;
  return entries.find((entry) => entry.block === node.block)?.name ?? node.block ?? node.id;
}

function conditionName(value: string, blocks: readonly BlockDto[], lang: AppLanguage, translate: (key: string) => string): string {
  const key = CONDITION_KEYS[value];
  if (key) return translate(key);
  for (const block of blocks) {
    const outcome = block.outcomes.find((candidate) => candidate.key === value);
    if (outcome) return outcome.label[lang];
  }
  return value;
}

function targetsFor(
  graph: FlowGraph,
  sourceId: string,
  entries: readonly PaletteEntryVm[],
): SelectOption[] {
  return graph.nodes
    .filter((node) => node.kind !== 'start' && node.id !== sourceId)
    .map((node) => ({ value: node.id, label: displayNodeName(node, entries) }));
}

export function toNodePanelVm(
  nodeId: string,
  graph: FlowGraph,
  blocks: readonly BlockDto[],
  roles: readonly ModelRoleDto[],
  lang: AppLanguage,
  translate: (key: string) => string,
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
  };
  const routeVm = routesFrom(graph, nodeId);
  const rows = routeVm.rows.map((row) => {
    const edge = graph.edges.find((candidate) => candidate.id === row.edgeId);
    const sourceId = edge?.source ?? nodeId;
    return {
      edgeId: row.edgeId,
      condition: row.whens.map((value) => conditionName(value, blocks, lang, translate)).join(', ') || null,
      targetId: row.targetId,
      targets: targetsFor(graph, sourceId, entries),
    };
  });
  const roundsNode = graph.nodes.find((candidate) => candidate.id === routeVm.roundsGateId);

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
    routes: {
      kind: node.kind,
      branched: routeVm.branched,
      rows,
      roundsGateId: routeVm.roundsGateId,
      roundsValue: roundsNode?.maxRounds ?? null,
    },
  };
}

export function toValidationErrorLines(
  errors: readonly Pick<WorkflowFieldErrorDto, 'field' | 'message'>[],
): readonly ProblemLineVm[] {
  return errors.map((error) => ({
    key: '',
    params: { name: '', item: '' },
    elementId: error.field,
    message: error.message,
  }));
}

export function toEdgePanelVm(
  edgeId: string,
  graph: FlowGraph,
  blocks: readonly BlockDto[],
  lang: AppLanguage,
  translate: (key: string) => string,
): EdgePanelVm | null {
  const edge = graph.edges.find((candidate) => candidate.id === edgeId);
  const source = graph.nodes.find((node) => node.id === edge?.source);
  if (!edge || !source) return null;
  const entries = toPaletteEntries(blocks, lang, translate);
  const rules = rulesFor(blocks, []);
  const conditions = conditionsFor(graph, rules, edge.id).map((value) => ({
    value,
    label: conditionName(value, blocks, lang, translate),
  }));

  return {
    edgeId,
    fromName: displayNodeName(source, entries),
    conditions,
    selected: edge.when,
    targets: targetsFor(graph, source.id, entries),
    targetId: edge.target,
  };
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
    const node = problem.elementId === null ? undefined : graph.nodes.find((candidate) => candidate.id === problem.elementId);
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
