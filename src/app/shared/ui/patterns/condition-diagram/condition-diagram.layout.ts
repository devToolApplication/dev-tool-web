import type { DiagramEdge, DiagramNode, DiagramPoint } from './condition-diagram.models';

export const COLUMN_WIDTH = 240;
export const ROW_HEIGHT = 84;

/**
 * Bố cục cây trái→phải: gốc bên trái, mỗi cấp một cột; lá xếp dọc lần lượt, cha nằm giữa các con.
 * Hàm thuần; cạnh trỏ tới nút không có bị bỏ qua.
 */
export function layoutTree(nodes: readonly DiagramNode[], edges: readonly DiagramEdge[]): Record<string, DiagramPoint> {
  const ids = new Set(nodes.map((n) => n.id));
  const kids = new Map<string, string[]>();
  const hasParent = new Set<string>();
  for (const e of edges) {
    if (!ids.has(e.source) || !ids.has(e.target)) continue;
    kids.set(e.source, [...(kids.get(e.source) ?? []), e.target]);
    hasParent.add(e.target);
  }
  const out: Record<string, DiagramPoint> = {};
  let nextRow = 0;
  const place = (id: string, depth: number): number => {
    const children = kids.get(id) ?? [];
    const rows = children.map((c) => place(c, depth + 1));
    const row = rows.length ? (rows[0] + rows[rows.length - 1]) / 2 : nextRow++;
    out[id] = { x: depth * COLUMN_WIDTH, y: row * ROW_HEIGHT };
    return row;
  };
  nodes.filter((n) => !hasParent.has(n.id)).forEach((n) => place(n.id, 0));
  return out;
}
