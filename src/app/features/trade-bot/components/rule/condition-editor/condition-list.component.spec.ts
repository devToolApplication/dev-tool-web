import { describe, expect, it } from 'vitest';
import type { CatalogEntry } from '../../../models/rule/rule.model';
import { atomicNode, groupNode, notNode } from '../../../models/setup/condition-tree';
import type { ConditionNode } from '../../../models/setup/setup-draft.model';
import { render } from '../../../testing/render';
import { ConditionListComponent } from './condition-list.component';

const catalog: CatalogEntry[] = [{ evaluator: 'RSI_THRESHOLD', concept: 'MOMENTUM', description: '', conditionals: [], facts: [], params: [{ name: 'period', kind: 'integer', min: 2, max: 100, default: 14, step: null, values: [], required: false, defaultValue: 14 }] }];
const tree = (): ConditionNode => groupNode('root', 'AND', [atomicNode('a', 'RSI_THRESHOLD', { period: 14 }), notNode('n', atomicNode('c', 'RSI_THRESHOLD', {}))]);
const make = (root: ConditionNode | null, extra: Record<string, unknown> = {}) => render(ConditionListComponent, { root, catalog, selectedId: null, issues: [], ...extra });

describe('ConditionListComponent', () => {
  it('hiện mỗi nút một dòng, thụt lề theo độ sâu', () => {
    const { el } = make(tree());
    const rows = el.querySelectorAll('[role="treeitem"]');
    expect(rows).toHaveLength(4);
    expect(rows[0].getAttribute('aria-level')).toBe('1');
    expect(rows[3].getAttribute('aria-level')).toBe('3');
  });

  it('cây rỗng hiện trạng thái rỗng, không có dòng', () => {
    const { el } = make(null);
    expect(el.querySelectorAll('[role="treeitem"]')).toHaveLength(0);
    expect(el.querySelector('[data-empty]')).not.toBeNull();
  });

  it('bấm dòng phát select với id nút', () => {
    const t = tree();
    const { c, el } = make(t);
    const seen: string[] = [];
    c.select.subscribe((id) => seen.push(id));
    (el.querySelectorAll('[role="treeitem"] button.row-main')[1] as HTMLButtonElement).click();
    expect(seen).toEqual([t.children![0].id]);
  });

  it('thêm điều kiện vào nhóm phát rootChange với alias duy nhất', () => {
    const t = tree();
    const { c } = make(t, { selectedId: t.id });
    const seen: (ConditionNode | null)[] = [];
    c.rootChange.subscribe((r) => seen.push(r));
    c.add('ATOMIC', 'RSI_THRESHOLD');
    const aliases = seen[0]!.children!.map((x) => x.alias);
    expect(aliases).toHaveLength(3);
    expect(new Set(aliases).size).toBe(3);
  });

  it('thêm khi cây rỗng tạo gốc AND chứa nút mới', () => {
    const { c } = make(null);
    const seen: (ConditionNode | null)[] = [];
    c.rootChange.subscribe((r) => seen.push(r));
    c.add('ATOMIC', 'RSI_THRESHOLD');
    expect(seen[0]).toMatchObject({ kind: 'GROUP', operator: 'AND' });
    expect(seen[0]!.children).toHaveLength(1);
  });

  it('nút xoá của nhóm gốc bị vô hiệu', () => {
    const { el } = make(tree());
    const del = el.querySelectorAll('[role="treeitem"]')[0].querySelector('[data-action="remove"] button') as HTMLButtonElement;
    expect(del.disabled).toBe(true);
  });

  it('dòng có lỗi hiện chấm đỏ và aria-label', () => {
    const t = tree();
    const { el } = make(t, { issues: [{ nodeId: t.children![0].id, message: 'period quá nhỏ' }] });
    const dot = el.querySelector('[data-issue]');
    expect(dot).not.toBeNull();
    expect(dot!.getAttribute('aria-label')).toContain('period quá nhỏ');
  });

  it('phím mũi tên đổi dòng chọn', () => {
    const t = tree();
    const { c, el } = make(t, { selectedId: t.id });
    const seen: string[] = [];
    c.select.subscribe((id) => seen.push(id));
    el.querySelector('[role="tree"]')!.dispatchEvent(new KeyboardEvent('keydown', { key: 'ArrowDown', bubbles: true }));
    el.querySelector('[role="tree"]')!.dispatchEvent(new KeyboardEvent('keydown', { key: 'ArrowUp', bubbles: true }));
    expect(seen).toEqual([t.children![0].id, t.id]);
  });

  it('xoá, nhân bản, lên/xuống phát rootChange', () => {
    const t = tree();
    const { c } = make(t);
    const seen: (ConditionNode | null)[] = [];
    c.rootChange.subscribe((r) => seen.push(r));
    c.remove(t.children![0].id);
    c.duplicate(t.children![0].id);
    c.move(t.children![0].id, 1);
    expect(seen[0]!.children).toHaveLength(1);
    expect(seen[1]!.children).toHaveLength(3);
    expect(seen[2]!.children![0].alias).toBe('n');
  });

  it('showTree=false: ẩn cây nhưng vẫn giữ thanh thêm điều kiện (chế độ sơ đồ)', () => {
    const { el } = make(tree(), { showTree: false });
    expect(el.querySelector('[data-toolbar]')).not.toBeNull();
    expect(el.querySelectorAll('[role="treeitem"]')).toHaveLength(0);
  });
});
