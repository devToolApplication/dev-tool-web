import { describe, expect, it } from 'vitest';
import { fromSetupSpec, toRuleSpec, toSetupCreateRequest } from './setup-draft.mapper';
import { emptyDraft } from './setup-draft.model';
import { atomicNode, groupNode } from './condition-tree';

const spec = {
  code: 'EURUSD_PULLBACK',
  side: 'BUY',
  triggerTimeframe: 'H1',
  universe: { instruments: ['EURUSD'] },
  rule: {
    alias: 'root',
    rule: {
      kind: 'GROUP',
      operator: 'AND',
      children: [
        { alias: 'rsi', rule: { kind: 'ATOMIC', evaluator: 'RSI_THRESHOLD', params: { period: 14, threshold: 30 }, timeframe: 'H1' } },
        { alias: 'not_x', rule: { kind: 'NOT', child: { alias: 'ma', rule: { kind: 'ATOMIC', evaluator: 'PRICE_MA', params: { mode: 'CROSS_ABOVE', crossMode: 'CLOSE' } } } } },
        { alias: 'seq', rule: { kind: 'SEQUENCE', steps: [{ alias: 's1', withinBars: 4, rule: { kind: 'REF', ref: 'trend_up', version: 2, paramOverrides: { period: 20 } } }] } },
      ],
    },
  },
  entry: { type: 'NEXT_OPEN' },
  stopLoss: { type: 'ATR', atrMult: 1.5 },
  takeProfit: { type: 'RR', ratio: 2 },
  timeExit: { maxBars: 48 },
  guards: { minRr: 1.2 },
  signalExpiryBars: 3,
  liveParams: { riskPct: 0.5 },
};

describe('setup-draft.mapper', () => {
  it('toSetupCreateRequest bỏ id và trường null', () => {
    const d = { ...emptyDraft(), code: 'A', instruments: ['EURUSD'], rule: groupNode('root', 'AND', [atomicNode('a', 'RSI_THRESHOLD', { period: 14 })]) };
    const out = toSetupCreateRequest(d);
    expect(JSON.stringify(out)).not.toContain('"id"');
    expect(out).not.toHaveProperty('stopLoss');
    expect(out).not.toHaveProperty('signalExpiryBars');
    expect(out['universe']).toEqual({ instruments: ['EURUSD'] });
    expect(out['entry']).toEqual({ type: 'NEXT_OPEN' });
  });

  it('fromSetupSpec rồi toSetupCreateRequest cho spec cũ (round-trip)', () => {
    expect(toSetupCreateRequest(fromSetupSpec(spec))).toEqual(spec);
  });

  it('giữ tham số evaluator lạ', () => {
    const odd = { ...spec, rule: { alias: 'a', rule: { kind: 'ATOMIC', evaluator: 'FUTURE_EVAL', params: { weird: [1, 2], nested: { k: 'v' } } } } };
    const out = toSetupCreateRequest(fromSetupSpec(odd));
    expect(out['rule']).toEqual(odd.rule);
  });

  it('nhận rule có kind ở gốc (alias root)', () => {
    const d = fromSetupSpec({ ...spec, rule: { kind: 'ATOMIC', evaluator: 'RSI_THRESHOLD', params: {} } });
    expect(d.rule).toMatchObject({ alias: 'root', kind: 'ATOMIC', evaluator: 'RSI_THRESHOLD' });
  });

  it('spec rỗng hoặc sai kiểu cho nháp rỗng, không ném lỗi', () => {
    expect(fromSetupSpec(null)).toEqual(emptyDraft());
    expect(fromSetupSpec({ rule: 'x', side: 'LONG' }).rule).toBeNull();
    expect(fromSetupSpec({ side: 'LONG' }).side).toBe('BUY');
  });

  it('id của các nút là duy nhất', () => {
    const d = fromSetupSpec(spec);
    const ids: string[] = [];
    const walk = (n: NonNullable<typeof d.rule>): void => {
      ids.push(n.id);
      n.children?.forEach(walk);
      if (n.child) walk(n.child);
      n.steps?.forEach((s) => walk(s.node));
    };
    walk(d.rule!);
    expect(new Set(ids).size).toBe(ids.length);
  });

  it('toRuleSpec trả spec trần {kind…} (BE POST /rules không nhận bọc alias), không id', () => {
    const d = fromSetupSpec(spec);
    expect(toRuleSpec(d.rule!)).toEqual(spec.rule.rule);
    expect(toRuleSpec(d.rule!)).not.toHaveProperty('alias');
  });
});
