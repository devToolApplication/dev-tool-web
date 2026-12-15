import type { CatalogEntry } from '../../../models/rule/rule.model';
import { atomicNode, childNodes, findNode, findParent, groupNode, notNode, refNode, sequenceNode, uniqueAlias } from '../../../models/setup/condition-tree';
import type { ConditionKind, ConditionNode } from '../../../models/setup/setup-draft.model';

export interface RowIssue {
  readonly nodeId: string | null;
  readonly message: string;
}

export interface ConditionRow {
  readonly node: ConditionNode;
  readonly depth: number;
  readonly isRoot: boolean;
  readonly canUp: boolean;
  readonly canDown: boolean;
  readonly issue: string | null;
}

/** Cây → danh sách dòng theo thứ tự hiển thị (thụt lề theo độ sâu). */
export function flattenRows(root: ConditionNode | null, issues: readonly RowIssue[]): ConditionRow[] {
  const out: ConditionRow[] = [];
  const walk = (n: ConditionNode, depth: number, index: number, siblings: number, movable: boolean): void => {
    out.push({
      node: n, depth, isRoot: depth === 0, issue: issues.find((i) => i.nodeId === n.id)?.message ?? null,
      canUp: movable && index > 0, canDown: movable && index < siblings - 1,
    });
    const kids = childNodes(n);
    const reorderable = n.kind === 'GROUP' || n.kind === 'SEQUENCE';
    kids.forEach((c, i) => walk(c, depth + 1, i, kids.length, reorderable));
  };
  if (root) walk(root, 0, 0, 1, false);
  return out;
}

const accepts = (n: ConditionNode): boolean => n.kind === 'GROUP' || n.kind === 'SEQUENCE' || (n.kind === 'NOT' && !n.child);

/** Nút sẽ nhận điều kiện mới: chính nút đang chọn nếu chứa được, không thì cha của nó, không chọn thì gốc. */
export function containerFor(root: ConditionNode | null, selectedId: string | null): string | null {
  if (!root) return null;
  const sel = selectedId ? findNode(root, selectedId) : null;
  if (!sel) return root.id;
  if (accepts(sel)) return sel.id;
  return findParent(root, sel.id)?.id ?? root.id;
}

/** Tham số mặc định của evaluator (chỉ tham số có mặc định). */
export function defaultParams(entry: CatalogEntry | undefined): Record<string, unknown> {
  const pairs = (entry?.params ?? []).filter((p) => p.defaultValue !== undefined).map((p) => [p.name, p.defaultValue] as const);
  return Object.fromEntries(pairs);
}

/** Nút mới theo loại; alias không trùng cây hiện có. `detail` là evaluator (ATOMIC) hoặc AND/OR (GROUP). */
export function newNodeFor(kind: ConditionKind, root: ConditionNode | null, catalog: readonly CatalogEntry[], detail?: string): ConditionNode {
  const alias = (base: string) => uniqueAlias(root, base);
  if (kind === 'ATOMIC') {
    const evaluator = detail ?? '';
    return atomicNode(alias(evaluator.toLowerCase() || 'cond'), evaluator, defaultParams(catalog.find((c) => c.evaluator === evaluator)));
  }
  if (kind === 'GROUP') return groupNode(alias(detail === 'OR' ? 'or' : 'and'), detail === 'OR' ? 'OR' : 'AND', []);
  if (kind === 'NOT') return notNode(alias('not'), undefined);
  if (kind === 'SEQUENCE') return sequenceNode(alias('seq'), []);
  return refNode(alias('ref'), '', 1);
}

/** Id dòng kế bên (±1) để điều hướng bàn phím; kẹp ở biên; chưa chọn thì dòng đầu. */
export function neighbourId(rows: readonly ConditionRow[], selectedId: string | null, delta: -1 | 1): string | null {
  if (rows.length === 0) return null;
  const i = rows.findIndex((r) => r.node.id === selectedId);
  if (i < 0) return rows[0].node.id;
  return rows[Math.min(rows.length - 1, Math.max(0, i + delta))].node.id;
}
