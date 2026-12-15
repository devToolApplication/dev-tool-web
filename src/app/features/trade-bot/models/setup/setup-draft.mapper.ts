import { dto, dtoList, isDto, type Dto } from '../dto';
import { newNodeId } from './condition-tree';
import { emptyDraft, type ConditionKind, type ConditionNode, type ExitBlock, type SetupDraft } from './setup-draft.model';

const KINDS: readonly ConditionKind[] = ['ATOMIC', 'GROUP', 'NOT', 'SEQUENCE', 'REF'];
const str = (v: unknown, fallback = ''): string => (typeof v === 'string' ? v : fallback);
const num = (v: unknown): number | null => (typeof v === 'number' && Number.isFinite(v) ? v : null);
const block = (v: unknown): ExitBlock | null => (isDto(v) ? v : null);

// ---------- spec → draft ----------

function parseInner(alias: string, r: Dto): ConditionNode | null {
  const kind = KINDS.find((k) => k === r['kind']);
  if (!kind) return null;
  const base = { id: newNodeId(), alias, kind };
  const tf = typeof r['timeframe'] === 'string' ? { timeframe: r['timeframe'] } : {};
  if (kind === 'ATOMIC') return { ...base, evaluator: str(r['evaluator']), params: dto(r['params']), ...tf };
  if (kind === 'GROUP') return { ...base, operator: r['operator'] === 'OR' ? 'OR' : 'AND', children: dtoList(r['children']).flatMap((c) => orEmpty(parseNode(c))) };
  if (kind === 'NOT') return { ...base, ...spreadChild(parseNode(r['child'])) };
  if (kind === 'REF') return { ...base, ref: str(r['ref']), version: num(r['version']) ?? 1, paramOverrides: dto(r['paramOverrides']), ...tf };
  return { ...base, steps: dtoList(r['steps']).flatMap((s) => parseStep(s)) };
}

const orEmpty = (n: ConditionNode | null): ConditionNode[] => (n ? [n] : []);
const spreadChild = (n: ConditionNode | null): { child?: ConditionNode } => (n ? { child: n } : {});

function parseStep(s: Dto): { alias: string; withinBars: number; node: ConditionNode }[] {
  const alias = str(s['alias']);
  const node = parseInner(alias, dto(s['rule']));
  return node ? [{ alias, withinBars: num(s['withinBars']) ?? 5, node }] : [];
}

/** Nhận `{alias, rule:{kind…}}` hoặc `{kind…}` ở gốc (BE tự bọc alias `root`). */
function parseNode(raw: unknown): ConditionNode | null {
  const d = dto(raw);
  if (typeof d['kind'] === 'string') return parseInner('root', d);
  return parseInner(str(d['alias']), dto(d['rule']));
}

export function fromSetupSpec(spec: unknown): SetupDraft {
  const s = dto(spec);
  const e = emptyDraft();
  const instruments = dto(s['universe'])['instruments'];
  return {
    ...e,
    code: str(s['code']),
    side: s['side'] === 'SELL' ? 'SELL' : 'BUY',
    triggerTimeframe: str(s['triggerTimeframe'], e.triggerTimeframe),
    instruments: Array.isArray(instruments) ? instruments.filter((x): x is string => typeof x === 'string') : [],
    signalExpiryBars: num(s['signalExpiryBars']),
    rule: parseNode(s['rule']),
    entryType: str(dto(s['entry'])['type'], e.entryType),
    stopLoss: block(s['stopLoss']),
    takeProfit: block(s['takeProfit']),
    timeExit: block(s['timeExit']),
    trailingStop: block(s['trailingStop']),
    partialTakeProfit: block(s['partialTakeProfit']),
    guards: block(s['guards']),
    liveParams: dto(s['liveParams']),
  };
}

// ---------- draft → request ----------

function nodeBody(n: ConditionNode): Dto {
  const tf = n.timeframe ? { timeframe: n.timeframe } : {};
  if (n.kind === 'ATOMIC') return { kind: 'ATOMIC', evaluator: n.evaluator ?? '', params: { ...n.params }, ...tf };
  if (n.kind === 'GROUP') return { kind: 'GROUP', operator: n.operator ?? 'AND', children: (n.children ?? []).map(wrap) };
  if (n.kind === 'NOT') return { kind: 'NOT', ...(n.child ? { child: wrap(n.child) } : {}) };
  if (n.kind === 'REF') return { kind: 'REF', ref: n.ref ?? '', version: n.version ?? 1, ...(n.paramOverrides ? { paramOverrides: { ...n.paramOverrides } } : {}), ...tf };
  return { kind: 'SEQUENCE', steps: (n.steps ?? []).map((s) => ({ alias: s.alias, withinBars: s.withinBars, rule: nodeBody(s.node) })) };
}

const wrap = (n: ConditionNode): Dto => ({ alias: n.alias, rule: nodeBody(n) });

/** Spec của riêng cây điều kiện: BE (`RuleSpecParser.parseSpec`) nhận spec trần `{kind…}`, không bọc `{alias, rule}` như trong setup; bỏ `id` của FE. */
export const toRuleSpec = (root: ConditionNode): Record<string, unknown> => nodeBody(root);

/** Body `POST /setups`: bỏ `id` của FE và mọi trường `null`. */
export function toSetupCreateRequest(d: SetupDraft): Record<string, unknown> {
  const optional: Record<string, unknown> = {
    stopLoss: d.stopLoss, takeProfit: d.takeProfit, timeExit: d.timeExit, guards: d.guards,
    signalExpiryBars: d.signalExpiryBars, trailingStop: d.trailingStop, partialTakeProfit: d.partialTakeProfit,
    liveParams: Object.keys(d.liveParams).length ? d.liveParams : null,
  };
  const present = Object.fromEntries(Object.entries(optional).filter(([, v]) => v !== null));
  return {
    code: d.code,
    side: d.side,
    triggerTimeframe: d.triggerTimeframe,
    universe: { instruments: [...d.instruments] },
    ...(d.rule ? { rule: wrap(d.rule) } : {}),
    entry: { type: d.entryType },
    ...present,
  };
}
