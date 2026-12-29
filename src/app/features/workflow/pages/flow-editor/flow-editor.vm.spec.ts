import { describe, expect, it } from 'vitest';
import { DEMO_BLOCKS } from '../../api/demo/demo-catalog';
import type { FlowGraph } from '../../../../shared/ui/patterns/bpmn-editor/bpmn-editor.models';
import type { FlowProblem } from '../../models/flow-check';
import workflowTranslations from '@core/i18n/features/workflow.i18n.json';
import { problemLineText, toProblemLines, toValidationErrorLines } from './flow-editor.vm';

const graph: FlowGraph = {
  nodes: [
    { id: 'named', kind: 'task', name: 'Tên trên sơ đồ', block: 'summary', modelRole: null, retry: null, maxRounds: null },
    { id: 'unnamed', kind: 'task', name: '  ', block: 'summary', modelRole: null, retry: null, maxRounds: null },
  ],
  edges: [],
};

describe('flow editor view models', () => {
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

  it('localizes expression server errors and keeps backend messages for other errors', () => {
    const codes = ['EXPRESSION_INVALID', 'EXPRESSION_UNKNOWN_VARIABLE', 'EXPRESSION_TYPE', 'EXPRESSION_UNKNOWN_RESULT', 'DEFAULT_MISSING'] as const;
    const routeGraph: FlowGraph = {
      nodes: [
        { id: 'branch', kind: 'gateway', name: 'Rẽ nhánh', block: 'branch', modelRole: null, retry: null, maxRounds: null },
        { id: 'target', kind: 'task', name: 'Ghi ngữ cảnh', block: 'context', modelRole: null, retry: null, maxRounds: null },
      ],
      edges: [{ id: 'route-pass', source: 'branch', target: 'target', name: '', when: null, condition: 'result == "pass"', order: 1, isDefault: false }],
    };
    const errors = [...codes, 'BLOCK_ERROR'].map((code) => ({ field: 'route-pass', code, message: 'Backend message' }));
    const lines = toValidationErrorLines(errors, routeGraph, DEMO_BLOCKS, 'vi');
    const translate = (key: string) => workflowTranslations.vi[key as keyof typeof workflowTranslations.vi];

    expect(lines.map((line) => line.elementId)).toEqual(errors.map(() => 'route-pass'));
    expect(problemLineText(lines[0]!, translate)).toContain('biểu thức sai cú pháp');
    expect(lines.at(-1)?.message).toBe('Backend message');
  });
});
