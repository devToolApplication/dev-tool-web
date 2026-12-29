import { describe, expect, it } from 'vitest';
import type { FlowGraph } from '../../../shared/ui/patterns/bpmn-editor/bpmn-editor.models';
import { checkFlow, isValidRetryDelays, isValidWaitMinutes } from './flow-check';
import {
  aFlow,
  addEdge,
  dropEdge,
  dropNode,
  patchEdge,
  patchNode,
  RULES,
} from '../testing/workflow.fixtures';

const codes = (graph: FlowGraph) => checkFlow(graph, RULES).map((problem) => `${problem.code}:${problem.elementId ?? ''}`);

const branchLoop = (condition: string | null, options: { isDefault?: boolean; hasExit?: boolean } = {}): FlowGraph => ({
  nodes: [
    { id: 'start', kind: 'start', name: 'Start', block: null, modelRole: null, retry: null, maxRounds: null },
    { id: 'work', kind: 'task', name: 'Work', block: 'translate', modelRole: 'translate', retry: null, maxRounds: null },
    { id: 'branch', kind: 'gateway', name: 'Loop?', block: 'branch', modelRole: null, retry: null, maxRounds: null },
    { id: 'done', kind: 'end', name: 'Done', block: 'done', modelRole: null, retry: null, maxRounds: null },
  ],
  edges: [
    { id: 'start-work', source: 'start', target: 'work', name: '', when: null, condition: null, order: null, isDefault: false },
    { id: 'work-branch', source: 'work', target: 'branch', name: '', when: null, condition: null, order: null, isDefault: false },
    { id: 'loop', source: 'branch', target: 'work', name: '', when: null, condition, order: 1, isDefault: options.isDefault ?? false },
    ...(options.hasExit === false ? [] : [{
      id: 'exit', source: 'branch', target: 'done', name: '', when: null, condition: null, order: 2, isDefault: true,
    }]),
  ],
});

describe('checkFlow', () => {
  it('luồng mẫu không có lỗi', () => expect(codes(aFlow())).toEqual([]));
  it('dây ra ô rẽ nhánh thiếu điều kiện', () =>
    expect(codes(patchEdge(aFlow(), 'pass', { when: null }))).toContain('WHEN_MISSING:result'));
  it('thiếu một kết quả của bước chấm', () =>
    expect(codes(dropEdge(aFlow(), 'fail'))).toContain('WHEN_UNCOVERED:result'));
  it('thiếu nhiều kết quả chỉ báo một lỗi chưa phủ', () => {
    const graph = dropEdge(dropEdge(aFlow(), 'pass'), 'fail');
    expect(codes(graph).filter((code) => code === 'WHEN_UNCOVERED:result')).toEqual(['WHEN_UNCOVERED:result']);
  });
  it('Bị chặn được bỏ trống', () => expect(codes(dropNode(aFlow(), 'stopBlocked'))).toEqual([]));
  it('khối có kết quả mà không qua rẽ nhánh', () => {
    const graph = addEdge(dropNode(aFlow(), 'result'), 'x', 'qa', 'summary');
    expect(codes(graph)).toContain('BRANCH_REQUIRED:qa');
  });
  it('vòng lặp không qua ô lượt', () =>
    expect(codes(patchNode(aFlow(), 'rounds', { block: 'branch' }))).toContain('LOOP_WITHOUT_LIMIT:'));
  it('vòng lặp chỉ qua retry được phép', () =>
    expect(codes(aFlow()).filter((code) => code.startsWith('LOOP_WITHOUT_LIMIT:'))).toEqual([]));
  it('vòng lặp sau khi hết lượt bị chặn', () =>
    expect(codes(patchEdge(aFlow(), 'over', { target: 'fix' }))).toContain('LOOP_WITHOUT_LIMIT:'));
  it('accepts a branch back edge that is false from round 10 for every result', () =>
    expect(codes(branchLoop('round < 10'))).not.toContain('LOOP_WITHOUT_LIMIT:'));
  it('warns when a branch back edge can remain true from round 10 onward', () =>
    expect(codes(branchLoop('round >= 10'))).toContain('LOOP_WITHOUT_LIMIT:'));
  it('does not accept a default route as a bounded loop back edge', () =>
    expect(codes(branchLoop('round < 10', { isDefault: true }))).toContain('LOOP_WITHOUT_LIMIT:'));
  it('requires an exit from a bounded gateway loop', () =>
    expect(codes(branchLoop('round < 10', { hasExit: false }))).toContain('LOOP_WITHOUT_LIMIT:'));
  it('keeps legacy rounds retry loops valid', () => {
    const graph: FlowGraph = {
      nodes: [
        { id: 'start', kind: 'start', name: 'Start', block: null, modelRole: null, retry: null, maxRounds: null },
        { id: 'rounds', kind: 'gateway', name: 'Rounds', block: 'rounds', modelRole: null, retry: null, maxRounds: 5 },
        { id: 'work', kind: 'task', name: 'Work', block: 'translate', modelRole: 'translate', retry: null, maxRounds: null },
      ],
      edges: [
        { id: 'start-rounds', source: 'start', target: 'rounds', name: '', when: null, condition: null, order: null, isDefault: false },
        { id: 'retry', source: 'rounds', target: 'work', name: '', when: 'retry', condition: null, order: 1, isDefault: false },
        { id: 'work-rounds', source: 'work', target: 'rounds', name: '', when: null, condition: null, order: null, isDefault: false },
      ],
    };

    expect(codes(graph)).not.toContain('LOOP_WITHOUT_LIMIT:');
  });
  it('ghi nhớ khi chưa chấm đạt', () => {
    const graph = patchEdge(aFlow(), 'f2', { target: 'summary' });
    expect(checkFlow(graph, RULES)).toContainEqual({ code: 'NEED_MISSING', elementId: 'summary', tag: 'passed' });
  });
  it('sửa xong phải chấm lại', () =>
    expect(codes(patchEdge(aFlow(), 'f4', { target: 'summary' }))).toContain('NEED_MISSING:summary'));
  it('tới Xong mà chưa dịch', () =>
    expect(codes(patchEdge(aFlow(), 'f1', { target: 'done' }))).toContain('END_NEED_MISSING:done'));
  it('khối đã bị gỡ', () => expect(codes(patchNode(aFlow(), 'fix', { block: 'gone' }))).toContain('UNKNOWN_BLOCK:fix'));
  it('vai trò model đã bị gỡ', () =>
    expect(codes(patchNode(aFlow(), 'fix', { modelRole: 'gone' }))).toContain('UNKNOWN_ROLE:fix'));
  it('khối chưa chọn việc', () => expect(codes(patchNode(aFlow(), 'fix', { block: null }))).toContain('NO_BLOCK:fix'));
  it('phần tử máy chưa hỗ trợ', () =>
    expect(codes(patchNode(aFlow(), 'fix', { kind: 'unsupported' }))).toContain('UNSUPPORTED:fix'));
  it('hai điểm bắt đầu', () => expect(codes(patchNode(aFlow(), 'done', { kind: 'start' }))).toContain('START_COUNT:'));
  it('khối việc có hai dây ra', () =>
    expect(codes(addEdge(aFlow(), 'x', 'translate', 'done'))).toContain('MANY_OUTGOING:translate'));

  const expressions = (pass: string, fail?: string): FlowGraph => {
    const blocked = aFlow().edges.find((edge) => edge.when === 'blocked')?.id ?? '';
    const graph = patchEdge(
      patchEdge(aFlow(), blocked, { when: null, condition: 'result == "blocked"' }),
      'pass', { when: null, condition: pass });
    return patchEdge(graph, 'fail', fail === undefined
      ? { when: null, isDefault: true }
      : { when: null, condition: fail });
  };

  it('a branch routed by expressions keeps the data its outcome gives', () =>
    expect(codes(expressions('result == "pass"'))).toEqual([]));

  it('the otherwise edge only receives what the other edges leave, as after converting "fail"', () =>
    expect(codes(expressions('result == "pass"'))).not.toContain('NEED_MISSING:fix'));

  it('data is not guaranteed when an expression lets other outcomes through', () =>
    expect(codes(expressions('result == "pass" || round > 2'))).toContain('NEED_MISSING:summary'));

  it.each([
    ['result == "pas', 'EXPRESSION_INVALID'],
    ['score > 1', 'EXPRESSION_UNKNOWN_VARIABLE'],
    ['round == "1"', 'EXPRESSION_TYPE'],
    ['result == "passed"', 'EXPRESSION_UNKNOWN_RESULT'],
  ])('reports %s on its edge as %s', (expression, code) =>
    expect(codes(expressions(expression))).toContain(`${code}:pass`));

  it('accepts a wait event with an AI boundary and expiry route', () => {
    const graph = aFlow();
    const waitGraph: FlowGraph = {
      nodes: [
        ...graph.nodes,
        {
          id: 'wait', kind: 'wait', name: 'Chờ model', block: 'wait', modelRole: null, retry: null,
          maxRounds: null, retryDelays: null, maxWaitMinutes: 11520, attachedToRef: null,
        },
        {
          id: 'waitTranslate', kind: 'waitBoundary', name: '', block: null, modelRole: null, retry: null,
          maxRounds: null, retryDelays: null, maxWaitMinutes: null, attachedToRef: 'translate',
        },
      ],
      edges: [
        ...graph.edges,
        { id: 'wait-boundary', source: 'waitTranslate', target: 'wait', name: '', when: null, condition: null, order: null, isDefault: false },
        { id: 'wait-expired', source: 'wait', target: 'stopBlocked', name: '', when: null, condition: null, order: null, isDefault: false },
      ],
    };

    expect(checkFlow(waitGraph, RULES)).toEqual([]);
  });

  it('rejects invalid wait and retry-delay settings', () => {
    const graph = aFlow();
    const invalidSettings: FlowGraph = {
      nodes: [
        ...graph.nodes.map((node) => node.id === 'translate' ? { ...node, retryDelays: '1,,15' } : node),
        {
          id: 'wait', kind: 'wait', name: 'Chờ model', block: 'wait', modelRole: null, retry: null,
          maxRounds: null, retryDelays: null, maxWaitMinutes: 0, attachedToRef: null,
        },
        {
          id: 'waitTranslate', kind: 'waitBoundary', name: '', block: null, modelRole: null, retry: null,
          maxRounds: null, retryDelays: null, maxWaitMinutes: null, attachedToRef: 'translate',
        },
      ],
      edges: [
        ...graph.edges,
        { id: 'wait-boundary', source: 'waitTranslate', target: 'wait', name: '', when: null, condition: null, order: null, isDefault: false },
        { id: 'wait-expired', source: 'wait', target: 'stopBlocked', name: '', when: null, condition: null, order: null, isDefault: false },
      ],
    };

    expect(codes(invalidSettings)).toEqual(['INVALID_SETTING:wait', 'INVALID_SETTING:translate']);
  });

  it('matches backend retry delay and wait-minute integer bounds', () => {
    expect(isValidRetryDelays('1, 5,15')).toBe(true);
    expect(isValidRetryDelays('+1,15')).toBe(true);
    expect(isValidRetryDelays('1,,15')).toBe(false);
    expect(isValidRetryDelays('1.5,15')).toBe(false);
    expect(isValidRetryDelays('2147483648')).toBe(false);
    expect(isValidWaitMinutes(11520)).toBe(true);
    expect(isValidWaitMinutes(0)).toBe(false);
    expect(isValidWaitMinutes(1.5)).toBe(false);
    expect(isValidWaitMinutes(2147483648)).toBe(false);
  });

  it('requires a fallback for expression branches and reports invalid expressions by edge id', () => {
    const graph = patchEdge(patchEdge(patchEdge(aFlow(), 'pass', {
      when: null, condition: 'result == "pass"', order: 1,
    }), 'blocked', {
      when: null, condition: '', order: 2,
    }), 'fail', {
      when: null, condition: null, isDefault: false, order: 3,
    });

    expect(codes(graph)).toContain('EXPRESSION_INVALID:blocked');
    expect(codes(graph)).toContain('DEFAULT_MISSING:pass');
  });

  it('reports missing and duplicate expression defaults on the affected edges', () => {
    const graph = patchEdge(patchEdge(patchEdge(aFlow(), 'pass', {
      when: null, condition: 'result == "pass"', isDefault: true, order: 1,
    }), 'blocked', {
      when: null, condition: 'result == "blocked"', isDefault: true, order: 2,
    }), 'fail', {
      when: null, condition: null, isDefault: false, order: 3,
    });

    expect(codes(graph)).toContain('DEFAULT_MISSING:pass');
    expect(codes(graph)).toContain('DEFAULT_MISSING:blocked');
  });

  it('rejects a negative expression-route order on that edge', () => {
    const graph = patchEdge(patchEdge(aFlow(), 'pass', {
      when: null, condition: 'result == "pass"', order: -1,
    }), 'fail', {
      when: null, condition: null, isDefault: true,
    });

    expect(codes(graph)).toContain('EXPRESSION_INVALID:pass');
  });

  it('accepts a legacy when branch without changing its validation behavior', () => {
    expect(codes(aFlow()).filter((code) => code.includes('WHEN_') || code.includes('DEFAULT_'))).toEqual([]);
  });
});
