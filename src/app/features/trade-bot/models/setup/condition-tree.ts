import type { ConditionNode, SequenceStep } from './setup-draft.model';

let counter = 0;
/** Id nút: bộ đếm trong module (không ngẫu nhiên) để test ổn định. */
export const newNodeId = (): string => `n${++counter}`;

const DEFAULT_WITHIN_BARS = 5;

export const atomicNode = (alias: string, evaluator: string, params: Record<string, unknown> = {}, timeframe?: string): ConditionNode => ({
  id: newNodeId(), alias, kind: 'ATOMIC', evaluator, params, ...(timeframe ? { timeframe } : {}),
});
export const groupNode = (alias: string, operator: 'AND' | 'OR', children: readonly ConditionNode[]): ConditionNode => ({ id: newNodeId(), alias, kind: 'GROUP', operator, children });
export const notNode = (alias: string, child: ConditionNode | undefined): ConditionNode => ({ id: newNodeId(), alias, kind: 'NOT', ...(child ? { child } : {}) });
export const sequenceNode = (alias: string, steps: readonly SequenceStep[]): ConditionNode => ({ id: newNodeId(), alias, kind: 'SEQUENCE', steps });
export const refNode = (alias: string, ref: string, version: number): ConditionNode => ({ id: newNodeId(), alias, kind: 'REF', ref, version });

/** Các nút con trực tiếp theo thứ tự hiển thị. */
export function childNodes(n: ConditionNode): readonly ConditionNode[] {
  if (n.kind === 'GROUP') return n.children ?? [];
  if (n.kind === 'NOT') return n.child ? [n.child] : [];
  if (n.kind === 'SEQUENCE') return (n.steps ?? []).map((s) => s.node);
  return [];
}

export function findNode(root: ConditionNode | null, id: string): ConditionNode | null {
  if (!root) return null;
  if (root.id === id) return root;
  for (const c of childNodes(root)) {
    const hit = findNode(c, id);
    if (hit) return hit;
  }
  return null;
}

/** Thay nút `id` bằng kết quả của `fn`; `fn` trả `undefined` nghĩa là xoá khỏi cha. Cây cũ không bị đổi. */
function rewrite(n: ConditionNode, id: string, fn: (hit: ConditionNode) => ConditionNode | readonly ConditionNode[] | undefined): ConditionNode {
  if (n.kind === 'GROUP' && n.children) {
    const children = n.children.flatMap((c) => (c.id === id ? asList(fn(c)) : [rewrite(c, id, fn)]));
    return { ...n, children };
  }
  if (n.kind === 'NOT' && n.child) {
    if (n.child.id === id) {
      const [only] = asList(fn(n.child));
      const { child: _drop, ...rest } = n;
      return only ? { ...rest, child: only } : rest;
    }
    return { ...n, child: rewrite(n.child, id, fn) };
  }
  if (n.kind === 'SEQUENCE' && n.steps) {
    const steps = n.steps.flatMap((s) => (s.node.id === id ? asList(fn(s.node)).map((node) => ({ ...s, node })) : [{ ...s, node: rewrite(s.node, id, fn) }]));
    return { ...n, steps };
  }
  return n;
}

const asList = (v: ConditionNode | readonly ConditionNode[] | undefined): readonly ConditionNode[] => (v === undefined ? [] : Array.isArray(v) ? v : [v as ConditionNode]);

function aliasesOf(n: ConditionNode, out: Set<string>): Set<string> {
  out.add(n.alias);
  n.steps?.forEach((s) => out.add(s.alias));
  childNodes(n).forEach((c) => aliasesOf(c, out));
  return out;
}

export function uniqueAlias(root: ConditionNode | null, base: string): string {
  const used = root ? aliasesOf(root, new Set()) : new Set<string>();
  if (!used.has(base)) return base;
  let i = 2;
  while (used.has(`${base}_${i}`)) i++;
  return `${base}_${i}`;
}

/** Thêm `node` vào `parentId`: GROUP thêm cuối, NOT nhận khi chưa có con, SEQUENCE thêm một bước. Parent không nhận → trả cây cũ. */
export function addChild(root: ConditionNode | null, parentId: string, node: ConditionNode): ConditionNode | null {
  const parent = findNode(root, parentId);
  if (!root || !parent) return root;
  const accepts = parent.kind === 'GROUP' || parent.kind === 'SEQUENCE' || (parent.kind === 'NOT' && !parent.child);
  if (!accepts) return root;
  return patchNode(root, parentId, (p) => {
    if (p.kind === 'GROUP') return { ...p, children: [...(p.children ?? []), node] };
    if (p.kind === 'NOT') return { ...p, child: node };
    return { ...p, steps: [...(p.steps ?? []), { alias: node.alias, withinBars: DEFAULT_WITHIN_BARS, node }] };
  });
}

function patchNode(root: ConditionNode, id: string, fn: (n: ConditionNode) => ConditionNode): ConditionNode {
  if (root.id === id) return fn(root);
  return rewrite(root, id, (hit) => fn(hit));
}

export function removeNode(root: ConditionNode | null, id: string): ConditionNode | null {
  if (!root) return null;
  return root.id === id ? null : rewrite(root, id, () => undefined);
}

export function updateNode(root: ConditionNode | null, id: string, patch: Partial<ConditionNode>): ConditionNode | null {
  if (!root) return null;
  const { id: _id, children: _c, child: _ch, steps: _s, ...safe } = patch;
  return patchNode(root, id, (n) => ({ ...n, ...safe }));
}

/** Đổi chỗ với anh em liền kề; ở biên thì trả đúng cây cũ. */
export function moveNode(root: ConditionNode | null, id: string, delta: -1 | 1): ConditionNode | null {
  if (!root) return null;
  const parent = findParent(root, id);
  if (!parent || (parent.kind !== 'GROUP' && parent.kind !== 'SEQUENCE')) return root;
  const list = parent.kind === 'GROUP' ? parent.children ?? [] : (parent.steps ?? []).map((s) => s.node);
  const i = list.findIndex((c) => c.id === id);
  const j = i + delta;
  if (i < 0 || j < 0 || j >= list.length) return root;
  return patchNode(root, parent.id, (p) => (p.kind === 'GROUP' ? { ...p, children: swap(p.children ?? [], i, j) } : { ...p, steps: swap(p.steps ?? [], i, j) }));
}

function swap<T>(arr: readonly T[], i: number, j: number): T[] {
  const out = [...arr];
  [out[i], out[j]] = [out[j], out[i]];
  return out;
}

export function findParent(root: ConditionNode, id: string): ConditionNode | null {
  for (const c of childNodes(root)) {
    if (c.id === id) return root;
    const hit = findParent(c, id);
    if (hit) return hit;
  }
  return null;
}

/** Sao chép cả cây con với id mới và alias không trùng cây hiện có. */
function cloneFresh(n: ConditionNode, root: ConditionNode, taken: Set<string>): ConditionNode {
  const alias = freshAlias(n.alias, root, taken);
  const copy: ConditionNode = { ...n, id: newNodeId(), alias };
  const clone = (c: ConditionNode) => cloneFresh(c, root, taken);
  return {
    ...copy,
    ...(n.children ? { children: n.children.map(clone) } : {}),
    ...(n.child ? { child: clone(n.child) } : {}),
    ...(n.steps ? { steps: n.steps.map((s) => { const node = clone(s.node); return { ...s, alias: node.alias, node }; }) } : {}),
  };
}

function freshAlias(base: string, root: ConditionNode, taken: Set<string>): string {
  const used = aliasesOf(root, new Set(taken));
  let alias = base;
  for (let i = 2; used.has(alias); i++) alias = `${base}_${i}`;
  taken.add(alias);
  return alias;
}

/** Nhân bản nút ngay sau bản gốc. Gốc hoặc con duy nhất của NOT không nhân bản được → cây cũ. */
export function duplicateNode(root: ConditionNode | null, id: string): ConditionNode | null {
  if (!root) return null;
  const target = findNode(root, id);
  const parent = findParent(root, id);
  if (!target || !parent || (parent.kind !== 'GROUP' && parent.kind !== 'SEQUENCE')) return root;
  const copy = cloneFresh(target, root, new Set());
  return rewrite(root, id, (hit) => [hit, copy]);
}

/** Bọc nút vào một nhóm AND/OR mới. */
export function wrapInGroup(root: ConditionNode | null, id: string, operator: 'AND' | 'OR'): ConditionNode | null {
  if (!root) return null;
  const alias = uniqueAlias(root, operator === 'AND' ? 'and' : 'or');
  return patchNode(root, id, (n) => groupNode(alias, operator, [n]));
}

interface Cursor { node: ConditionNode; param: string | null }

const INDEX = /^(children|steps)\[(\d+)\]$/;

/** Đường dẫn lỗi BE (`rule.rule.children[2].rule.child.rule.params.period`) → nút và tham số tương ứng. */
export function resolveIssueTarget(field: string, root: ConditionNode | null): { nodeId: string; param: string | null } | null {
  const tokens = field.split('.');
  if (!root || tokens[0] !== 'rule') return null;
  let cur: Cursor = { node: root, param: null };
  for (let i = 1; i < tokens.length; i++) {
    const t = tokens[i];
    if (t === 'rule') continue;
    if (t === 'params') return { nodeId: cur.node.id, param: tokens[i + 1] ?? null };
    const next = step(cur.node, t);
    if (next === 'stop') break;
    if (!next) return null;
    cur = { node: next, param: null };
  }
  return { nodeId: cur.node.id, param: cur.param };
}

/** Đi một bước xuống con; `stop` khi token là thuộc tính của chính nút; `null` khi chỉ số/nhánh không tồn tại. */
function step(n: ConditionNode, token: string): ConditionNode | 'stop' | null {
  const m = INDEX.exec(token);
  if (m) {
    const list = m[1] === 'children' ? n.children ?? [] : (n.steps ?? []).map((s) => s.node);
    return list[Number(m[2])] ?? null;
  }
  if (token === 'child') return n.child ?? null;
  return 'stop';
}

/** Sửa alias/withinBars của một bước SEQUENCE; chỉ số ngoài phạm vi → cây cũ. */
export function updateStep(root: ConditionNode | null, seqId: string, index: number, patch: Partial<Pick<SequenceStep, 'alias' | 'withinBars'>>): ConditionNode | null {
  const seq = findNode(root, seqId);
  if (!root || !seq?.steps?.[index]) return root;
  return patchNode(root, seqId, (n) => ({ ...n, steps: (n.steps ?? []).map((s, i) => (i === index ? { ...s, ...patch } : s)) }));
}
