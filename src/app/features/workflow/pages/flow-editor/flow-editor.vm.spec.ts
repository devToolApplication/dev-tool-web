import { describe, expect, it } from 'vitest';
import { DEMO_BLOCKS, DEMO_ROLES } from '../../api/demo/demo-catalog';
import type { FlowGraph } from '../../../../shared/ui/patterns/bpmn-editor/bpmn-editor.models';
import type { FlowProblem } from '../../models/flow-check';
import {
  groupBlocks,
  orderRoles,
  plainText,
  toEdgePanelVm,
  toNodePanelVm,
  toPaletteEntries,
  toProblemLines,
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
      { name: 'Ghi nhớ', entries: [expect.objectContaining({ block: 'summary' })] },
    ]);
  });

  it('adds all four control blocks and maps rounds to a gateway', () => {
    const entries = toPaletteEntries(DEMO_BLOCKS, 'vi', (key) => key);

    expect(entries.filter((entry) => ['branch', 'rounds', 'stop', 'done'].includes(entry.block)).map((entry) => entry.block))
      .toEqual(['branch', 'rounds', 'stop', 'done']);
    expect(entries.find((entry) => entry.block === 'rounds')?.kind).toBe('gateway');
  });

  it('keeps the selected control entry and excludes start and self from node targets', () => {
    const controlGraph: FlowGraph = {
      nodes: [
        { id: 'start', kind: 'start', name: 'Bắt đầu', block: null, modelRole: null, retry: null, maxRounds: null },
        { id: 'rounds', kind: 'gateway', name: 'Còn lượt sửa?', block: 'rounds', modelRole: null, retry: null, maxRounds: 5 },
        { id: 'done', kind: 'end', name: 'Xong', block: 'done', modelRole: null, retry: null, maxRounds: null },
      ],
      edges: [{ id: 'to-done', source: 'rounds', target: 'done', name: '', when: 'over' }],
    };
    const translate = (key: string) => key;
    const panel = toNodePanelVm('rounds', controlGraph, DEMO_BLOCKS, DEMO_ROLES, 'vi', translate);

    expect(panel?.selectedEntry?.block).toBe('rounds');
    expect(panel?.routes?.rows[0]?.targets.map((target) => target.value)).toEqual(['done']);
  });

  it('excludes the source node and start node from edge target options', () => {
    const panel = toEdgePanelVm('to-done', {
      nodes: [
        { id: 'start', kind: 'start', name: 'Bắt đầu', block: null, modelRole: null, retry: null, maxRounds: null },
        { id: 'task', kind: 'task', name: 'Dịch', block: 'translate', modelRole: null, retry: null, maxRounds: null },
        { id: 'done', kind: 'end', name: 'Xong', block: 'done', modelRole: null, retry: null, maxRounds: null },
      ],
      edges: [{ id: 'to-done', source: 'task', target: 'done', name: '', when: null }],
    }, DEMO_BLOCKS, 'vi', (key) => key);

    expect(panel?.targets.map((target) => target.value)).toEqual(['done']);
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

  it('clamps the rounds limit to one through ten', () => {
    expect(clampRounds(0)).toBe(1);
    expect(clampRounds(11)).toBe(10);
  });
});
