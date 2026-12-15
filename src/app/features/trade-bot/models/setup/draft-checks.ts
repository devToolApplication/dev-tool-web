import { childNodes } from './condition-tree';
import type { ConditionNode, SetupDraft } from './setup-draft.model';

export interface LocalIssue {
  readonly nodeId: string | null;
  readonly messageKey: string;
}

const K = 'tradeBot.setupCreate.issue.';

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
  if (d.timeExit?.['maxBars'] == null) out.push({ nodeId: null, messageKey: `${K}timeExitMissing` });
  if (d.guards?.['minSlAtr'] == null || d.guards['maxSlAtr'] == null) out.push({ nodeId: null, messageKey: `${K}guardsMissing` });
  if (d.signalExpiryBars == null) out.push({ nodeId: null, messageKey: `${K}expiryMissing` });
  return out;
}
