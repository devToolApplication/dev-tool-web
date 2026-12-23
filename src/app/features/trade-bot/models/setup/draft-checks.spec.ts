import { describe, expect, it } from 'vitest';
import { atomicNode, groupNode, notNode, refNode, sequenceNode } from './condition-tree';
import { localIssues } from './draft-checks';
import type { SetupDraft } from './setup-draft.model';
import { emptyDraft } from './setup-draft.model';

const exits = { stopLoss: { type: 'ATR', atrMult: 2 }, takeProfit: { type: 'RR', ratio: 2 }, timeExit: { maxBars: 20 }, guards: { minSlAtr: 0.5, maxSlAtr: 3 }, signalExpiryBars: 10 };
const base = (rule: SetupDraft['rule']): SetupDraft => ({ ...emptyDraft(), code: 'S1', instruments: ['EURUSD'], ...exits, rule });
const keys = (d: SetupDraft) => localIssues(d).map((i) => i.messageKey);
const rsi = (alias: string) => atomicNode(alias, 'RSI_THRESHOLD', {});

describe('localIssues', () => {
  it('cây null → noRule', () => {
    expect(keys(base(null))).toEqual(['tradeBot.setupCreate.issue.noRule']);
  });

  it('nhóm rỗng chỉ đúng nút nhóm', () => {
    const g = groupNode('g', 'AND', []);
    expect(localIssues(base(g))).toEqual([{ nodeId: g.id, messageKey: 'tradeBot.setupCreate.issue.emptyGroup' }]);
  });

  it('NOT thiếu con', () => {
    const n = notNode('n', undefined);
    expect(keys(base(n))).toEqual(['tradeBot.setupCreate.issue.notMissingChild']);
  });

  it('chuỗi 0 bước', () => {
    expect(keys(base(sequenceNode('s', [])))).toEqual(['tradeBot.setupCreate.issue.emptySequence']);
  });

  it('alias trùng báo ở nút xuất hiện sau', () => {
    const a1 = rsi('x');
    const a2 = rsi('x');
    const issues = localIssues(base(groupNode('r', 'AND', [a1, a2])));
    expect(issues).toEqual([{ nodeId: a2.id, messageKey: 'tradeBot.setupCreate.issue.aliasDuplicate' }]);
  });

  it('alias rỗng', () => {
    const a = rsi('  ');
    expect(localIssues(base(a))).toEqual([{ nodeId: a.id, messageKey: 'tradeBot.setupCreate.issue.aliasBlank' }]);
  });

  it('code rỗng và instruments rỗng không gắn nút nào', () => {
    const d = { ...base(rsi('a')), code: ' ', instruments: [] };
    expect(localIssues(d)).toEqual([
      { nodeId: null, messageKey: 'tradeBot.setupCreate.issue.codeBlank' },
      { nodeId: null, messageKey: 'tradeBot.setupCreate.issue.noInstrument' },
    ]);
  });

  it('thiếu cắt lỗ → stopLossMissing (BE bắt buộc stopLoss)', () => {
    const d = { ...base(rsi('a')), stopLoss: null };
    expect(localIssues(d)).toEqual([{ nodeId: null, messageKey: 'tradeBot.setupCreate.issue.stopLossMissing' }]);
  });

  it('thiếu chốt lời, thoát theo thời gian, rào chắn, hạn tín hiệu → từng lỗi riêng (BE bắt buộc)', () => {
    const d = { ...base(rsi('a')), takeProfit: null, timeExit: { other: 1 }, guards: { minSlAtr: 0.5 }, signalExpiryBars: null };
    expect(keys(d)).toEqual(['takeProfitMissing', 'timeExitMissing', 'guardsMissing', 'expiryMissing'].map((k) => `tradeBot.setupCreate.issue.${k}`));
  });

  it('đủ điều kiện → mảng rỗng', () => {
    expect(localIssues(base(groupNode('r', 'AND', [rsi('a'), rsi('b')])))).toEqual([]);
  });

  it('nút tham chiếu chưa chọn rule → refMissing gắn đúng nút (BE từ chối ref rỗng)', () => {
    const ref = refNode('r', '', 1);
    const d = base(groupNode('root', 'AND', [rsi('a'), ref]));
    expect(localIssues(d)).toEqual([{ nodeId: ref.id, messageKey: 'tradeBot.setupCreate.issue.refMissing' }]);
  });
});

describe('localIssues: tham số của loại thoát đã chọn (BE bắt buộc)', () => {
  const missing = (stopLoss: Record<string, unknown>, takeProfit: Record<string, unknown>) =>
    localIssues({ ...base(rsi('a')), stopLoss, takeProfit }).map((i) => [i.messageKey.split('.').at(-1), i.param]);

  it('ATR thiếu atrMult, RR thiếu ratio → báo từng tham số', () => {
    expect(missing({ type: 'ATR' }, { type: 'RR' })).toEqual([['stopLossParamMissing', 'atrMult'], ['takeProfitParamMissing', 'ratio']]);
  });
  it('SWING cần lookbackBars, bufferAtr không bắt buộc; FACT cần fact và bufferAtr', () => {
    expect(missing({ type: 'SWING' }, { type: 'FACT' })).toEqual([['stopLossParamMissing', 'lookbackBars'], ['takeProfitParamMissing', 'fact']]);
    expect(missing({ type: 'FACT', fact: 'a.b' }, { type: 'SWING', lookbackBars: 20 })).toEqual([['stopLossParamMissing', 'bufferAtr']]);
  });
});
