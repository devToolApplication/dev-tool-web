import { describe, expect, it } from 'vitest';
import type { DiagramEdge, DiagramNode } from './condition-diagram.models';
import { COLUMN_WIDTH, ROW_HEIGHT, layoutTree } from './condition-diagram.layout';

const n = (id: string): DiagramNode => ({ id, kind: 'LEAF', title: id, subtitle: '', invalid: false });
const e = (source: string, target: string): DiagramEdge => ({ id: `${source}-${target}`, source, target });

describe('layoutTree', () => {
  it('cây rỗng trả {}', () => {
    expect(layoutTree([], [])).toEqual({});
  });

  it('cây một nút ở gốc toạ độ', () => {
    expect(layoutTree([n('a')], [])).toEqual({ a: { x: 0, y: 0 } });
  });

  it('gốc bên trái, mỗi cấp một cột', () => {
    const p = layoutTree([n('r'), n('a'), n('b'), n('c')], [e('r', 'a'), e('r', 'b'), e('a', 'c')]);
    expect(p['r'].x).toBe(0);
    expect(p['a'].x).toBe(COLUMN_WIDTH);
    expect(p['b'].x).toBe(COLUMN_WIDTH);
    expect(p['c'].x).toBe(COLUMN_WIDTH * 2);
  });

  it('anh em không chồng nhau và cha nằm giữa các con', () => {
    const p = layoutTree([n('r'), n('a'), n('b'), n('c')], [e('r', 'a'), e('r', 'b'), e('r', 'c')]);
    const ys = ['a', 'b', 'c'].map((k) => p[k].y);
    expect(ys[1] - ys[0]).toBeGreaterThanOrEqual(ROW_HEIGHT);
    expect(ys[2] - ys[1]).toBeGreaterThanOrEqual(ROW_HEIGHT);
    expect(p['r'].y).toBe(ys[1]);
  });

  it('lá của các nhánh khác nhau không chồng nhau', () => {
    const p = layoutTree([n('r'), n('a'), n('b'), n('a1'), n('a2'), n('b1')], [e('r', 'a'), e('r', 'b'), e('a', 'a1'), e('a', 'a2'), e('b', 'b1')]);
    const leaves = ['a1', 'a2', 'b1'].map((k) => p[k].y).sort((x, y) => x - y);
    expect(leaves[1] - leaves[0]).toBeGreaterThanOrEqual(ROW_HEIGHT);
    expect(leaves[2] - leaves[1]).toBeGreaterThanOrEqual(ROW_HEIGHT);
  });

  it('cạnh trỏ tới nút không tồn tại bị bỏ qua, không ném lỗi', () => {
    expect(layoutTree([n('a')], [e('a', 'ghost')])).toEqual({ a: { x: 0, y: 0 } });
  });
});
