import { describe, expect, it } from 'vitest';
import type { ConditionNode } from './setup-draft.model';
import {
  addChild, atomicNode, duplicateNode, findNode, groupNode, moveNode, notNode, removeNode, resolveIssueTarget, sequenceNode, uniqueAlias, updateNode, updateStep, wrapInGroup,
} from './condition-tree';

const rsi = (alias: string) => atomicNode(alias, 'RSI_THRESHOLD', { period: 14 });
const tree = (): ConditionNode => groupNode('root', 'AND', [rsi('a'), rsi('b'), notNode('n', rsi('c'))]);

describe('condition-tree', () => {
  it('addChild vào GROUP thêm cuối danh sách', () => {
    const t = tree();
    const next = addChild(t, t.id, rsi('d'))!;
    expect(next.children!.map((c) => c.alias)).toEqual(['a', 'b', 'n', 'd']);
  });

  it('addChild vào ATOMIC bị từ chối (trả cây cũ)', () => {
    const t = tree();
    expect(addChild(t, t.children![0].id, rsi('x'))).toBe(t);
  });

  it('addChild vào NOT chỉ nhận khi chưa có con', () => {
    const t = tree();
    const notId = t.children![2].id;
    expect(addChild(t, notId, rsi('x'))).toBe(t);
    const empty = groupNode('r', 'AND', [notNode('n2', undefined)]);
    expect(findNode(addChild(empty, empty.children![0].id, rsi('x')), empty.children![0].id)!.child!.alias).toBe('x');
  });

  it('addChild vào SEQUENCE thêm một bước withinBars mặc định', () => {
    const s = sequenceNode('s', []);
    const next = addChild(s, s.id, rsi('step1'))!;
    expect(next.steps).toHaveLength(1);
    expect(next.steps![0]).toMatchObject({ alias: 'step1', withinBars: 5 });
  });

  it('moveNode ở biên đầu/cuối không đổi', () => {
    const t = tree();
    expect(moveNode(t, t.children![0].id, -1)).toBe(t);
    expect(moveNode(t, t.children![2].id, 1)).toBe(t);
  });

  it('moveNode đổi chỗ với anh em', () => {
    const t = tree();
    const next = moveNode(t, t.children![0].id, 1)!;
    expect(next.children!.map((c) => c.alias)).toEqual(['b', 'a', 'n']);
  });

  it('removeNode gốc → null', () => {
    const t = tree();
    expect(removeNode(t, t.id)).toBeNull();
  });

  it('removeNode con của NOT làm NOT thiếu con', () => {
    const t = tree();
    const next = removeNode(t, t.children![2].child!.id)!;
    expect(next.children![2].child).toBeUndefined();
  });

  it('duplicateNode sinh alias duy nhất và id mới, chèn ngay sau bản gốc', () => {
    const t = tree();
    const next = duplicateNode(t, t.children![0].id)!;
    expect(next.children!.map((c) => c.alias)).toEqual(['a', 'a_2', 'b', 'n']);
    const ids = next.children!.map((c) => c.id);
    expect(new Set(ids).size).toBe(ids.length);
  });

  it('duplicateNode nhóm: alias và id của cả cây con đều mới', () => {
    const t = groupNode('r', 'AND', [groupNode('g', 'OR', [rsi('x'), rsi('y')])]);
    const next = duplicateNode(t, t.children![0].id)!;
    const dup = next.children![1];
    expect(dup.alias).toBe('g_2');
    expect(dup.children!.map((c) => c.alias)).toEqual(['x_2', 'y_2']);
  });

  it('không đổi cây gốc (bất biến)', () => {
    const t = tree();
    const snapshot = JSON.stringify(t);
    addChild(t, t.id, rsi('z'));
    removeNode(t, t.children![0].id);
    moveNode(t, t.children![0].id, 1);
    duplicateNode(t, t.children![0].id);
    updateNode(t, t.id, { operator: 'OR' });
    wrapInGroup(t, t.children![0].id, 'OR');
    expect(JSON.stringify(t)).toBe(snapshot);
  });

  it('updateNode không cho đổi id và children qua patch', () => {
    const t = tree();
    const next = updateNode(t, t.id, { operator: 'OR', id: 'hack', children: [] })!;
    expect(next.operator).toBe('OR');
    expect(next.id).toBe(t.id);
    expect(next.children).toHaveLength(3);
  });

  it('wrapInGroup bọc nút vào nhóm mới có alias duy nhất', () => {
    const t = tree();
    const next = wrapInGroup(t, t.children![0].id, 'OR')!;
    const g = next.children![0];
    expect(g.kind).toBe('GROUP');
    expect(g.operator).toBe('OR');
    expect(g.children![0].alias).toBe('a');
  });

  it('uniqueAlias thêm hậu tố _n khi trùng', () => {
    const t = tree();
    expect(uniqueAlias(t, 'zzz')).toBe('zzz');
    expect(uniqueAlias(t, 'a')).toBe('a_2');
  });

  it('resolveIssueTarget cho rule.rule.children[2].rule.child.rule.params.period', () => {
    const t = tree();
    const r = resolveIssueTarget('rule.rule.children[2].rule.child.rule.params.period', t);
    expect(r).toEqual({ nodeId: t.children![2].child!.id, param: 'period' });
  });

  it('resolveIssueTarget vào steps[i]', () => {
    const s = sequenceNode('s', [{ alias: 'p1', withinBars: 3, node: rsi('p1') }]);
    const r = resolveIssueTarget('rule.rule.steps[0].rule.params.period', s);
    expect(r).toEqual({ nodeId: s.steps![0].node.id, param: 'period' });
  });

  it('resolveIssueTarget lỗi ở chính nút (không có params) trả param null', () => {
    const t = tree();
    expect(resolveIssueTarget('rule.rule.children[0].alias', t)).toEqual({ nodeId: t.children![0].id, param: null });
  });

  it('resolveIssueTarget không khớp → null', () => {
    const t = tree();
    expect(resolveIssueTarget('rule.rule.children[9].rule.params.x', t)).toBeNull();
    expect(resolveIssueTarget('code', t)).toBeNull();
    expect(resolveIssueTarget('rule', null)).toBeNull();
  });

  it('updateStep đổi alias/withinBars của đúng bước, không đổi cây cũ', () => {
    const s = sequenceNode('s', [{ alias: 'p1', withinBars: 3, node: rsi('p1') }, { alias: 'p2', withinBars: 4, node: rsi('p2') }]);
    const before = JSON.stringify(s);
    const next = updateStep(s, s.id, 1, { withinBars: 9 })!;
    expect(next.steps!.map((x) => x.withinBars)).toEqual([3, 9]);
    expect(updateStep(s, s.id, 5, { withinBars: 1 })).toBe(s);
    expect(JSON.stringify(s)).toBe(before);
  });
});
