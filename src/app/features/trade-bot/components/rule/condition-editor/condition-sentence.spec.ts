import { describe, expect, it } from 'vitest';
import type { CatalogEntry } from '../../../models/rule/rule.model';
import { atomicNode, groupNode, notNode, refNode, sequenceNode } from '../../../models/setup/condition-tree';
import { conditionSentence } from './condition-sentence';

const catalog: CatalogEntry[] = [{ evaluator: 'RSI_THRESHOLD', concept: 'MOMENTUM', description: '', params: [], conditionals: [], facts: [] }];
const K = 'tradeBot.setupCreate.sentence.';

describe('conditionSentence', () => {
  it('ATOMIC RSI_THRESHOLD ra key kèm params và timeframe', () => {
    const n = atomicNode('a', 'RSI_THRESHOLD', { threshold: 30, period: 14 }, 'H1');
    expect(conditionSentence(n, catalog)).toEqual({ key: `${K}atomicTf`, values: { evaluator: 'RSI_THRESHOLD', params: 'period=14, threshold=30', timeframe: 'H1' } });
  });

  it('ATOMIC không timeframe dùng key atomic', () => {
    expect(conditionSentence(atomicNode('a', 'RSI_THRESHOLD', {}), catalog).key).toBe(`${K}atomic`);
  });

  it('mảng tham số nối bằng dấu phẩy', () => {
    const n = atomicNode('a', 'RSI_THRESHOLD', { tfs: ['M15', 'H1'] });
    expect(conditionSentence(n, catalog).values['params']).toBe('tfs=M15,H1');
  });

  it('GROUP AND/OR kèm số điều kiện con', () => {
    expect(conditionSentence(groupNode('g', 'AND', [atomicNode('a', 'RSI_THRESHOLD'), atomicNode('b', 'RSI_THRESHOLD')]), catalog)).toEqual({ key: `${K}groupAnd`, values: { n: 2 } });
    expect(conditionSentence(groupNode('g', 'OR', []), catalog)).toEqual({ key: `${K}groupOr`, values: { n: 0 } });
  });

  it('NOT', () => {
    expect(conditionSentence(notNode('n', undefined), catalog)).toEqual({ key: `${K}not`, values: {} });
  });

  it('SEQUENCE kèm số bước', () => {
    expect(conditionSentence(sequenceNode('s', []), catalog)).toEqual({ key: `${K}sequence`, values: { n: 0 } });
  });

  it('REF kèm rule và version', () => {
    expect(conditionSentence(refNode('r', 'trend_up', 2), catalog)).toEqual({ key: `${K}ref`, values: { ref: 'trend_up', version: 2 } });
  });

  it('evaluator lạ dùng key unknownEvaluator, không ném lỗi', () => {
    expect(conditionSentence(atomicNode('a', 'FUTURE_EVAL', {}), catalog)).toEqual({ key: 'tradeBot.setupCreate.unknownEvaluator', values: { evaluator: 'FUTURE_EVAL' } });
  });
});
