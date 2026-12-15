export type DiagramNodeKind = 'AND' | 'OR' | 'NOT' | 'LEAF' | 'SEQUENCE' | 'REF';

/** Nút của sơ đồ (kiểu của dự án; không lộ kiểu thư viện vẽ). */
export interface DiagramNode {
  readonly id: string;
  readonly kind: DiagramNodeKind;
  readonly title: string;
  readonly subtitle: string;
  readonly invalid: boolean;
}

export interface DiagramEdge {
  readonly id: string;
  readonly source: string;
  readonly target: string;
}

export interface DiagramPoint {
  readonly x: number;
  readonly y: number;
}
