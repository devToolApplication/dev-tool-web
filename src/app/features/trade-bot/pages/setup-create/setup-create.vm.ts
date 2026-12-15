import type { DiagramEdge, DiagramNode } from '@shared/ui/patterns/condition-diagram/condition-diagram.models';
import type { RowIssue } from '../../components/rule/condition-editor/condition-list.vm';
import type { DetailIssue } from '../../components/rule/condition-editor/condition-detail.component';
import type { CatalogEntry } from '../../models/rule/rule.model';
import { childNodes } from '../../models/setup/condition-tree';
import type { ConditionNode } from '../../models/setup/setup-draft.model';
import type { DraftIssue } from '../../stores/manual-setup.store';

const EXIT_BLOCKS = ['stopLoss', 'takeProfit', 'timeExit', 'guards', 'trailingStop', 'partialTakeProfit'];
export const isExitField = (field: string): boolean => EXIT_BLOCKS.some((b) => field === b || field.startsWith(`${b}.`));

function toDiagramNode(n: ConditionNode, invalid: boolean): DiagramNode {
  if (n.kind === 'GROUP') return { id: n.id, kind: n.operator === 'OR' ? 'OR' : 'AND', title: n.operator ?? 'AND', subtitle: n.alias, invalid };
  if (n.kind === 'ATOMIC') return { id: n.id, kind: 'LEAF', title: n.evaluator ?? '', subtitle: n.alias, invalid };
  if (n.kind === 'REF') return { id: n.id, kind: 'REF', title: n.ref || n.alias, subtitle: n.alias, invalid };
  return { id: n.id, kind: n.kind, title: n.kind === 'NOT' ? 'NOT' : 'SEQUENCE', subtitle: n.alias, invalid };
}

/** Cây → mô hình sơ đồ (nút + cạnh cha→con) cho `app-condition-diagram`. */
export function buildDiagram(root: ConditionNode | null, _catalog: readonly CatalogEntry[], issues: readonly DraftIssue[]): { nodes: DiagramNode[]; edges: DiagramEdge[] } {
  const nodes: DiagramNode[] = [];
  const edges: DiagramEdge[] = [];
  const bad = new Set(issues.map((i) => i.nodeId).filter((x): x is string => x !== null));
  const walk = (n: ConditionNode): void => {
    nodes.push(toDiagramNode(n, bad.has(n.id)));
    for (const c of childNodes(n)) {
      edges.push({ id: `${n.id}-${c.id}`, source: n.id, target: c.id });
      walk(c);
    }
  };
  if (root) walk(root);
  return { nodes, edges };
}

export const rowIssues = (issues: readonly DraftIssue[]): RowIssue[] =>
  issues.filter((i) => i.nodeId !== null).map((i) => ({ nodeId: i.nodeId, message: i.message }));

export const nodeIssuesFor = (issues: readonly DraftIssue[], nodeId: string | null): DetailIssue[] =>
  nodeId === null ? [] : issues.filter((i) => i.nodeId === nodeId).map((i) => ({ param: i.param, message: i.message }));

/** Lỗi server theo đường dẫn khối thoát (`stopLoss.atrMult`). */
export const exitIssueMap = (issues: readonly DraftIssue[]): Record<string, string> =>
  Object.fromEntries(issues.filter((i) => isExitField(i.field)).map((i) => [i.field, i.message]));

/** Lỗi không gắn được vào nút hay ô thoát nào: hiện ở đầu trang. */
export const topIssues = (issues: readonly DraftIssue[]): string[] =>
  issues.filter((i) => i.nodeId === null && !isExitField(i.field)).map((i) => i.message);

/** `from=<code>@<version>` của đường dẫn nhân bản; sai định dạng → null. */
export function parseCloneSource(raw: string | null): { code: string; version: number } | null {
  const m = /^([^@]+)@(\d+)$/.exec(raw ?? '');
  const version = m ? Number(m[2]) : 0;
  return m && version > 0 ? { code: m[1], version } : null;
}
