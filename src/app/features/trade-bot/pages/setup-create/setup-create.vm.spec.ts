import { describe, expect, it } from 'vitest';
import type { CatalogEntry } from '../../models/rule/rule.model';
import { atomicNode, groupNode, notNode } from '../../models/setup/condition-tree';
import type { DraftIssue } from '../../stores/manual-setup.store';
import { buildDiagram, parseCloneSource, exitIssueMap, nodeIssuesFor, rowIssues, topIssues } from './setup-create.vm';

const catalog: CatalogEntry[] = [{ evaluator: 'RSI', concept: 'C', description: '', params: [], conditionals: [], facts: [] }];
const issue = (over: Partial<DraftIssue>): DraftIssue => ({ field: 'x', nodeId: null, param: null, message: 'm', ...over });

describe('setup-create.vm', () => {
  it('buildDiagram: nút, cạnh và loại theo cây', () => {
    const leaf = atomicNode('a', 'RSI', { period: 14 });
    const n = notNode('n', atomicNode('c', 'RSI'));
    const root = groupNode('root', 'OR', [leaf, n]);
    const d = buildDiagram(root, catalog, []);
    expect(d.nodes.map((x) => x.kind)).toEqual(['OR', 'LEAF', 'NOT', 'LEAF']);
    expect(d.nodes[1]).toMatchObject({ title: 'RSI', subtitle: 'a' });
    expect(d.edges.map((e) => [e.source, e.target])).toEqual([[root.id, leaf.id], [root.id, n.id], [n.id, n.child!.id]]);
  });

  it('buildDiagram: nút có lỗi được đánh dấu invalid', () => {
    const leaf = atomicNode('a', 'RSI');
    const root = groupNode('root', 'AND', [leaf]);
    const d = buildDiagram(root, catalog, [issue({ nodeId: leaf.id })]);
    expect(d.nodes.map((x) => x.invalid)).toEqual([false, true]);
  });

  it('buildDiagram(null) rỗng', () => {
    expect(buildDiagram(null, catalog, [])).toEqual({ nodes: [], edges: [] });
  });

  it('rowIssues và nodeIssuesFor chỉ lấy lỗi có nodeId', () => {
    const list = [issue({ nodeId: 'n1', param: 'period', message: 'a' }), issue({ nodeId: null, message: 'b' }), issue({ nodeId: 'n1', param: null, message: 'c' })];
    expect(rowIssues(list)).toEqual([{ nodeId: 'n1', message: 'a' }, { nodeId: 'n1', message: 'c' }]);
    expect(nodeIssuesFor(list, 'n1')).toEqual([{ param: 'period', message: 'a' }, { param: null, message: 'c' }]);
    expect(nodeIssuesFor(list, null)).toEqual([]);
  });

  it('exitIssueMap lấy lỗi theo đường dẫn khối thoát', () => {
    const list = [issue({ field: 'stopLoss.atrMult', message: 'sai' }), issue({ field: 'rule.rule.x', nodeId: 'n' })];
    expect(exitIssueMap(list)).toEqual({ 'stopLoss.atrMult': 'sai' });
  });

  it('topIssues: lỗi không gắn được vào nút hay ô thoát hiện ở đầu trang', () => {
    const list = [issue({ field: 'code', message: 'mã trùng' }), issue({ field: 'stopLoss.x' }), issue({ field: 'rule', nodeId: 'n' })];
    expect(topIssues(list)).toEqual(['mã trùng']);
  });
});

describe('parseCloneSource', () => {
  it('đọc code@version', () => {
    expect(parseCloneSource('EUR_TREND@3')).toEqual({ code: 'EUR_TREND', version: 3 });
  });
  it('sai định dạng hoặc rỗng → null', () => {
    for (const bad of [null, '', 'abc', 'abc@', '@3', 'a@0', 'a@x', 'a@-1', 'a@1.5']) expect(parseCloneSource(bad)).toBeNull();
  });
});
