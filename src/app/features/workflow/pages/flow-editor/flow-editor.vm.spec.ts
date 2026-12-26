import { describe, expect, it } from 'vitest';
import { DEMO_BLOCKS, DEMO_ROLES } from '../../api/demo/demo-catalog';
import type { FlowGraph } from '../../../../shared/ui/patterns/bpmn-editor/bpmn-editor.models';
import type { FlowProblem } from '../../models/flow-check';
import { groupBlocks, orderRoles, plainText, toPaletteEntries, toProblemLines } from './flow-editor.vm';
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
