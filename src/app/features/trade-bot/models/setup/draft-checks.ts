import { childNodes } from './condition-tree';
import type { ConditionNode, SetupDraft } from './setup-draft.model';

export interface LocalIssue {
  readonly nodeId: string | null;
  readonly messageKey: string;
  /** Tên tham số còn thiếu, hiện sau câu thông báo. */
  readonly param?: string;
}

const K = 'tradeBot.setupCreate.issue.';

/** Tham số BE bắt buộc theo từng loại thoát (SetupCompiler); thiếu thì không lưu được. */
const REQUIRED_EXIT_PARAMS: Readonly<Record<'stopLoss' | 'takeProfit', Readonly<Record<string, readonly string[]>>>> = {
  stopLoss: { SWING: ['lookbackBars'], FACT: ['fact', 'bufferAtr'], ATR: ['atrMult'] },
  takeProfit: { RR: ['ratio'], SWING: ['lookbackBars'], ATR: ['atrMult'], FACT: ['fact'] },
};

function missingExitParams(d: SetupDraft, block: 'stopLoss' | 'takeProfit'): LocalIssue[] {
  const value = d[block];
  const required = REQUIRED_EXIT_PARAMS[block][String(value?.['type'])] ?? [];
  return required
    .filter((param) => value?.[param] == null || value[param] === '')
    .map((param) => ({ nodeId: null, messageKey: `${K}${block}ParamMissing`, param }));
}

function structure(n: ConditionNode): string | null {
  if (!n.alias.trim()) return 'aliasBlank';
  if (n.kind === 'GROUP' && !n.children?.length) return 'emptyGroup';
  if (n.kind === 'NOT' && !n.child) return 'notMissingChild';
  if (n.kind === 'SEQUENCE' && !n.steps?.length) return 'emptySequence';
  if (n.kind === 'REF' && !n.ref) return 'refMissing';
  return null;
}

function walk(n: ConditionNode, seen: Set<string>, out: LocalIssue[]): void {
  const key = structure(n);
  if (key) out.push({ nodeId: n.id, messageKey: K + key });
  else if (seen.has(n.alias)) out.push({ nodeId: n.id, messageKey: `${K}aliasDuplicate` });
  seen.add(n.alias);
  childNodes(n).forEach((c) => walk(c, seen, out));
}

/** Lỗi bắt được ngay trên máy, trước khi gọi BE: nút suy biến, alias rỗng/trùng, thiếu code, instrument hoặc cắt lỗ (BE bắt buộc `stopLoss`). */
export function localIssues(d: SetupDraft): readonly LocalIssue[] {
  const out: LocalIssue[] = [];
  if (!d.rule) out.push({ nodeId: null, messageKey: `${K}noRule` });
  else walk(d.rule, new Set(), out);
  if (!d.code.trim()) out.push({ nodeId: null, messageKey: `${K}codeBlank` });
  if (d.instruments.length === 0) out.push({ nodeId: null, messageKey: `${K}noInstrument` });
  // BE bắt buộc các khối thoát lệnh và hạn tín hiệu (SetupRequestParser); báo hết một lượt thay vì từng lỗi một.
  if (!d.stopLoss) out.push({ nodeId: null, messageKey: `${K}stopLossMissing` });
  if (!d.takeProfit) out.push({ nodeId: null, messageKey: `${K}takeProfitMissing` });
  out.push(...missingExitParams(d, 'stopLoss'), ...missingExitParams(d, 'takeProfit'));
  if (d.timeExit?.['maxBars'] == null) out.push({ nodeId: null, messageKey: `${K}timeExitMissing` });
  if (d.guards?.['minSlAtr'] == null || d.guards['maxSlAtr'] == null) out.push({ nodeId: null, messageKey: `${K}guardsMissing` });
  if (d.signalExpiryBars == null) out.push({ nodeId: null, messageKey: `${K}expiryMissing` });
  return out;
}
