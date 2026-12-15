import { describe, expect, it } from 'vitest';
import type { CatalogEntry } from '../../../models/rule/rule.model';
import { atomicNode, groupNode, notNode, sequenceNode } from '../../../models/setup/condition-tree';
import { containerFor, defaultParams, flattenRows, newNodeFor, neighbourId } from './condition-list.vm';

const entry = (evaluator: string, params: CatalogEntry['params']): CatalogEntry => ({ evaluator, concept: 'C', description: '', params, conditionals: [], facts: [] });
const p = (name: string, defaultValue: unknown, required = false) => ({ name, kind: 'number' as const, min: null, max: null, default: null, step: null, values: [], required, defaultValue });

describe('condition-list.vm', () => {
  it('flattenRows: mỗi nút một dòng, thụt lề theo độ sâu', () => {
    const a = atomicNode('a', 'X');
    const n = notNode('n', atomicNode('c', 'X'));
    const root = groupNode('root', 'AND', [a, n]);
    const rows = flattenRows(root, []);
    expect(rows.map((r) => [r.node.alias, r.depth])).toEqual([['root', 0], ['a', 1], ['n', 1], ['c', 2]]);
  });

  it('flattenRows gắn lỗi theo nodeId và đánh dấu nút gốc / biên anh em', () => {
    const a = atomicNode('a', 'X');
    const b = atomicNode('b', 'X');
    const root = groupNode('root', 'AND', [a, b]);
    const rows = flattenRows(root, [{ nodeId: b.id, message: 'sai' }]);
    expect(rows[2].issue).toBe('sai');
    expect(rows[0].isRoot).toBe(true);
    expect([rows[1].canUp, rows[1].canDown, rows[2].canUp, rows[2].canDown]).toEqual([false, true, true, false]);
  });

  it('flattenRows(null) rỗng', () => {
    expect(flattenRows(null, [])).toEqual([]);
  });

  it('containerFor: nút chứa được thì chọn chính nó, nút lá thì lấy cha, không chọn thì gốc', () => {
    const a = atomicNode('a', 'X');
    const g = groupNode('g', 'OR', [a]);
    const root = groupNode('root', 'AND', [g]);
    expect(containerFor(root, g.id)).toBe(g.id);
    expect(containerFor(root, a.id)).toBe(g.id);
    expect(containerFor(root, null)).toBe(root.id);
    expect(containerFor(null, null)).toBeNull();
  });

  it('containerFor: SEQUENCE chứa được; NOT đã có con thì lấy cha', () => {
    const s = sequenceNode('s', []);
    const n = notNode('n', atomicNode('c', 'X'));
    const root = groupNode('root', 'AND', [s, n]);
    expect(containerFor(root, s.id)).toBe(s.id);
    expect(containerFor(root, n.id)).toBe(root.id);
  });

  it('defaultParams lấy defaultValue của tham số, bỏ tham số không có mặc định', () => {
    expect(defaultParams(entry('X', [p('period', 14), p('mode', undefined, true)]))).toEqual({ period: 14 });
  });

  it('newNodeFor tạo nút đúng loại với alias duy nhất', () => {
    const root = groupNode('root', 'AND', [atomicNode('rsi', 'RSI')]);
    const cat = [entry('RSI', [p('period', 14)])];
    const a = newNodeFor('ATOMIC', root, cat, 'RSI');
    expect(a).toMatchObject({ kind: 'ATOMIC', evaluator: 'RSI', params: { period: 14 } });
    expect(a.alias).not.toBe('rsi');
    expect(newNodeFor('GROUP', root, cat, 'OR')).toMatchObject({ kind: 'GROUP', operator: 'OR', children: [] });
    expect(newNodeFor('NOT', root, cat)).toMatchObject({ kind: 'NOT' });
    expect(newNodeFor('SEQUENCE', root, cat)).toMatchObject({ kind: 'SEQUENCE', steps: [] });
    expect(newNodeFor('REF', root, cat)).toMatchObject({ kind: 'REF', ref: '', version: 1 });
  });

  it('neighbourId đi lên/xuống theo thứ tự dòng, kẹp ở biên', () => {
    const a = atomicNode('a', 'X');
    const root = groupNode('root', 'AND', [a]);
    const rows = flattenRows(root, []);
    expect(neighbourId(rows, root.id, 1)).toBe(a.id);
    expect(neighbourId(rows, a.id, 1)).toBe(a.id);
    expect(neighbourId(rows, root.id, -1)).toBe(root.id);
    expect(neighbourId(rows, null, 1)).toBe(root.id);
  });
});
