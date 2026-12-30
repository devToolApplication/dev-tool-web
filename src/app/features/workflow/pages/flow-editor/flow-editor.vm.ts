import type { AppLanguage } from '@core/i18n/i18n.service';
import workflowTranslations from '@core/i18n/features/workflow.i18n.json';
import type { FlowGraph } from '../../../../shared/ui/patterns/bpmn-editor/bpmn-editor.models';
import type { FlowProblem } from '../../models/flow-check';
import type { BlockDto, WorkflowFieldErrorDto } from '../../models/workflow.dto';

export interface ProblemLineVm {
  readonly key: string;
  readonly params: { readonly name: string; readonly item: string };
  readonly elementId: string | null;
  readonly message?: string;
}

type WorkflowTranslationKey = keyof typeof workflowTranslations.vi;

const CONTROL_NAME_KEYS: Readonly<Record<string, WorkflowTranslationKey>> = {
  branch: 'workflow.palette.control.branch',
  rounds: 'workflow.palette.control.rounds',
  wait: 'workflow.palette.control.wait',
  stop: 'workflow.palette.control.stop',
  done: 'workflow.palette.control.done',
};

const PROBLEM_CODES = new Set([
  'START_COUNT', 'UNSUPPORTED', 'NO_BLOCK', 'UNKNOWN_BLOCK', 'UNKNOWN_ROLE', 'UNREACHABLE',
  'NO_OUTGOING', 'MANY_OUTGOING', 'BRANCH_REQUIRED', 'BRANCH_SOURCE', 'WHEN_MISSING',
  'WHEN_DUPLICATE', 'WHEN_INVALID', 'WHEN_UNCOVERED', 'LOOP_WITHOUT_LIMIT', 'NEED_MISSING',
  'END_NEED_MISSING', 'INVALID_SETTING', 'EXPRESSION_INVALID', 'EXPRESSION_UNKNOWN_VARIABLE',
  'EXPRESSION_TYPE', 'EXPRESSION_UNKNOWN_RESULT', 'DEFAULT_MISSING',
]);
const EXPRESSION_PROBLEM_CODES = new Set([
  'EXPRESSION_INVALID', 'EXPRESSION_UNKNOWN_VARIABLE', 'EXPRESSION_TYPE',
  'EXPRESSION_UNKNOWN_RESULT', 'DEFAULT_MISSING',
]);

const translatedName = (key: WorkflowTranslationKey, lang: AppLanguage): string => workflowTranslations[lang][key];

function problemCodeKey(code: FlowProblem['code']): string {
  const [first, ...rest] = code.toLowerCase().split('_');
  return `${first ?? 'unknown'}${rest.map((part) => part[0]?.toUpperCase() + part.slice(1)).join('')}`;
}

function nodeName(
  node: FlowGraph['nodes'][number] | undefined,
  blocks: ReadonlyMap<string, BlockDto>,
  lang: AppLanguage,
): string {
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

function problemItem(
  problem: FlowProblem,
  node: FlowGraph['nodes'][number] | undefined,
  blocks: ReadonlyMap<string, BlockDto>,
  lang: AppLanguage,
): string {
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

export function problemLineText(line: ProblemLineVm, translate: (key: string) => string): string {
  if (line.message !== undefined) return line.message;
  const translateParameter = (value: string): string => value.startsWith('workflow.') ? translate(value) : value;
  return translate(line.key)
    .replaceAll('{name}', translateParameter(line.params.name))
    .replaceAll('{item}', translateParameter(line.params.item));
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
