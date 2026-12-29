import { describe, expect, it } from 'vitest';
import { DEMO_BLOCKS, DEMO_ROLES } from '../../api/demo/demo-catalog';
import type { FlowGraph } from '../../../../shared/ui/patterns/bpmn-editor/bpmn-editor.models';
import type { FlowProblem } from '../../models/flow-check';
import workflowTranslations from '@core/i18n/features/workflow.i18n.json';
import {
  groupBlocks,
  orderRoles,
  plainText,
  problemLineText,
  toEdgePanelVm,
  toNodePanelVm,
  toPaletteEntries,
  toProblemLines,
  toValidationErrorLines,
} from './flow-editor.vm';
import { clampRounds } from './panels/node-routes/node-routes.component';

const graph: FlowGraph = {
  nodes: [
    { id: 'named', kind: 'task', name: 'Tên trên sơ đồ', block: 'summary', modelRole: null, retry: null, maxRounds: null },
    { id: 'unnamed', kind: 'task', name: '  ', block: 'summary', modelRole: null, retry: null, maxRounds: null },
  ],
  edges: [],
};

describe('flow editor view models', () => {
  it('normalizes Vietnamese text for accent-insensitive search', () => {
    expect(plainText('Tóm tắt Đạt')).toBe('tom tat dat');
  });

  it('finds a block by an unaccented query and groups it', () => {
    const entries = toPaletteEntries(DEMO_BLOCKS, 'vi', (key) => key);

    expect(groupBlocks(entries, 'tom tat')).toEqual([
      { name: 'workflow.palette.group.ai', entries: [expect.objectContaining({ block: 'summary' })] },
    ]);
  });

  it('offers service blocks that do not use AI and hides human blocks the engine cannot run', () => {
    const service = { ...DEMO_BLOCKS[0]!, key: 'publish', usesAi: false };

    const offered = toPaletteEntries([...DEMO_BLOCKS, service], 'vi', (key) => key).map((entry) => entry.block);

    expect(offered).toContain('publish');
    expect(offered).not.toContain('approve');
  });

  it('adds control blocks and maps rounds and wait to their editor element kinds', () => {
    const entries = toPaletteEntries(DEMO_BLOCKS, 'vi', (key) => key);

    expect(entries.filter((entry) => ['branch', 'rounds', 'wait', 'stop', 'done'].includes(entry.block)).map((entry) => entry.block))
      .toEqual(['branch', 'rounds', 'wait', 'stop', 'done']);
    expect(entries.find((entry) => entry.block === 'rounds')?.kind).toBe('gateway');
    expect(entries.find((entry) => entry.block === 'wait')?.kind).toBe('wait');
    expect(entries.find((entry) => entry.block === 'wait')?.disabled).toBe(false);
    expect(toPaletteEntries(DEMO_BLOCKS, 'vi', (key) => key, true).find((entry) => entry.block === 'wait')?.disabled).toBe(true);
  });

  it('keeps legacy retry routes but does not show destination selectors on regular tasks', () => {
    const controlGraph: FlowGraph = {
      nodes: [
        { id: 'start', kind: 'start', name: 'Bắt đầu', block: null, modelRole: null, retry: null, maxRounds: null },
        { id: 'rounds', kind: 'gateway', name: 'Còn lượt sửa?', block: 'rounds', modelRole: null, retry: null, maxRounds: 5 },
        { id: 'done', kind: 'end', name: 'Xong', block: 'done', modelRole: null, retry: null, maxRounds: null },
      ],
      edges: [{ id: 'to-done', source: 'rounds', target: 'done', name: '', when: 'over', condition: null, order: null, isDefault: false }],
    };
    const translate = (key: string) => key;
    const panel = toNodePanelVm('rounds', controlGraph, DEMO_BLOCKS, DEMO_ROLES, 'vi', translate);

    expect(panel?.selectedEntry?.block).toBe('rounds');
    expect(panel?.routes?.rows).toEqual([expect.objectContaining({ edgeId: 'to-done', targetName: 'Xong', legacyWhen: 'over' })]);
    const taskPanel = toNodePanelVm('done', controlGraph, DEMO_BLOCKS, DEMO_ROLES, 'vi', translate);
    expect(taskPanel?.routes).toBeNull();
  });

  it('renders edge destination as text and exposes its expression metadata', () => {
    const panel = toEdgePanelVm('to-done', {
      nodes: [
        { id: 'start', kind: 'start', name: 'Bắt đầu', block: null, modelRole: null, retry: null, maxRounds: null },
        { id: 'task', kind: 'task', name: 'Dịch', block: 'translate', modelRole: null, retry: null, maxRounds: null },
        { id: 'done', kind: 'end', name: 'Xong', block: 'done', modelRole: null, retry: null, maxRounds: null },
      ],
      edges: [{ id: 'to-done', source: 'task', target: 'done', name: '', when: null, condition: 'result == "done"', order: 2, isDefault: false }],
    }, DEMO_BLOCKS, 'vi', (key) => key);

    expect(panel).toMatchObject({ targetName: 'Xong', condition: 'result == "done"', order: 2, isDefault: false });
    expect(panel).not.toHaveProperty('targets');
  });

  it('orders branch routes, marks the legacy last route as fallback, and converts prior outcomes', () => {
    const branchGraph: FlowGraph = {
      nodes: [
        { id: 'qa', kind: 'task', name: 'Chấm bản dịch', block: 'qa', modelRole: 'review', retry: null, maxRounds: null, retryDelays: null, maxWaitMinutes: null },
        { id: 'branch', kind: 'gateway', name: 'Kết quả?', block: 'branch', modelRole: null, retry: null, maxRounds: null },
        { id: 'context', kind: 'task', name: 'Ghi ngữ cảnh', block: 'context', modelRole: 'translate', retry: null, maxRounds: null },
        { id: 'blocked', kind: 'end', name: 'Dừng: bị chặn', block: 'stop', modelRole: null, retry: null, maxRounds: null },
        { id: 'rounds', kind: 'gateway', name: 'Còn lượt sửa?', block: 'rounds', modelRole: null, retry: null, maxRounds: 5 },
      ],
      edges: [
        { id: 'pass', source: 'branch', target: 'context', name: '', when: 'pass', condition: null, order: 1, isDefault: false },
        { id: 'blockedEdge', source: 'branch', target: 'blocked', name: '', when: 'blocked', condition: null, order: 2, isDefault: false },
        { id: 'fail', source: 'branch', target: 'rounds', name: '', when: 'fail', condition: null, order: 3, isDefault: false },
      ],
    };
    const panel = toNodePanelVm('branch', branchGraph, DEMO_BLOCKS, DEMO_ROLES, 'vi', (key) => key);

    expect(panel?.routes?.rows.map((row) => [row.edgeId, row.targetName, row.condition, row.isDefault])).toEqual([
      ['pass', 'Ghi ngữ cảnh', 'result == "pass"', false],
      ['blockedEdge', 'Dừng: bị chặn', 'result == "blocked"', false],
      ['fail', 'Còn lượt sửa?', null, true],
    ]);
  });

  it('keeps an unavailable chosen block selected while marking it missing', () => {
    const panel = toNodePanelVm('removed', {
      nodes: [{ id: 'removed', kind: 'task', name: 'Old step', block: 'removed-service', modelRole: null, retry: null, maxRounds: null }],
      edges: [],
    }, DEMO_BLOCKS, DEMO_ROLES, 'vi', (key) => key);

    expect(panel?.selectedEntry?.block).toBe('removed-service');
    expect(panel?.missingBlock).toBe(true);
  });

  it('includes block and outcome output tags once each', () => {
    const qa = DEMO_BLOCKS.find((block) => block.key === 'qa');
    const passOutcome = qa?.outcomes.find((outcome) => outcome.key === 'pass');
    if (!qa || !passOutcome) throw new Error('Expected QA pass outcome');
    const duplicateBlock = {
      ...qa,
      gives: passOutcome.gives,
      outcomes: [...qa.outcomes, { ...passOutcome, key: 'pass-again' }],
    };
    const blocks = DEMO_BLOCKS.map((block) => block.key === 'qa' ? duplicateBlock : block);
    const panel = toNodePanelVm('qa', {
      nodes: [{ id: 'qa', kind: 'task', name: 'Chấm bản dịch', block: 'qa', modelRole: null, retry: null, maxRounds: null }],
      edges: [],
    }, blocks, DEMO_ROLES, 'vi', (key) => key);

    expect(panel?.outputTags.map((tag) => tag.key)).toEqual(['passed', 'review-notes']);
  });

  it('puts the selected role first and its fallback second', () => {
    expect(orderRoles(DEMO_ROLES, 'fast', 'translate').slice(0, 2).map((role) => role.key))
      .toEqual(['fast', 'translate']);
  });

  it('uses the diagram name, then the block name, in problem parameters', () => {
    const problems: readonly FlowProblem[] = [
      { code: 'UNKNOWN_BLOCK', elementId: 'named', tag: null },
      { code: 'UNKNOWN_BLOCK', elementId: 'unnamed', tag: null },
    ];

    expect(toProblemLines(problems, graph, DEMO_BLOCKS, 'vi')).toEqual([
      {
        key: 'workflow.check.problem.unknownBlock',
        params: { name: 'Tên trên sơ đồ', item: 'Tóm tắt chương' },
        elementId: 'named',
      },
      {
        key: 'workflow.check.problem.unknownBlock',
        params: { name: 'Tóm tắt chương', item: 'Tóm tắt chương' },
        elementId: 'unnamed',
      },
    ]);
  });

  it('localizes expression server errors and keeps each edge id for its route', () => {
    const errorCodes = [
      'EXPRESSION_INVALID',
      'EXPRESSION_UNKNOWN_VARIABLE',
      'EXPRESSION_TYPE',
      'EXPRESSION_UNKNOWN_RESULT',
      'DEFAULT_MISSING',
    ] as const;
    const graph: FlowGraph = {
      nodes: [
        { id: 'branch', kind: 'gateway', name: 'Rẽ nhánh', block: 'branch', modelRole: null, retry: null, maxRounds: null },
        { id: 'target', kind: 'task', name: 'Ghi ngữ cảnh', block: 'context', modelRole: null, retry: null, maxRounds: null },
      ],
      edges: [{
        id: 'route-pass', source: 'branch', target: 'target', name: '', when: null,
        condition: 'result == "pass"', order: 1, isDefault: false,
      }],
    };
    const errors = errorCodes.map((code) => ({ field: 'route-pass', code, message: 'Backend message' }));
    const viLines = toValidationErrorLines(errors, graph, DEMO_BLOCKS, 'vi');
    const enLines = toValidationErrorLines(errors, graph, DEMO_BLOCKS, 'en');
    const viTranslation = (key: string) => workflowTranslations.vi[key as keyof typeof workflowTranslations.vi];
    const enTranslation = (key: string) => workflowTranslations.en[key as keyof typeof workflowTranslations.en];

    expect(viLines.map((line) => line.elementId)).toEqual(errorCodes.map(() => 'route-pass'));
    expect(viLines.every((line) => problemLineText(line, viTranslation).includes('Ghi ngữ cảnh'))).toBe(true);
    expect(problemLineText(viLines[0]!, viTranslation)).toContain('biểu thức sai cú pháp');
    expect(problemLineText(enLines[0]!, enTranslation)).toContain('expression is invalid');
    expect(enLines.every((line) => problemLineText(line, enTranslation).includes('Ghi ngữ cảnh'))).toBe(true);
  });

  it('clamps the rounds limit to one through ten', () => {
    expect(clampRounds(0)).toBe(1);
    expect(clampRounds(11)).toBe(10);
  });
});
