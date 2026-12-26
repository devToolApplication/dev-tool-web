import { describe, expect, it } from 'vitest';
import { conditionsFor, routesFrom } from './flow-routes';
import { aFlow, addEdge, dropEdge, patchEdge, RULES } from '../testing/workflow.fixtures';

describe('routesFrom', () => {
  it('khối chấm liệt kê mọi đích, kể cả quá lượt', () => {
    expect(routesFrom(aFlow(), 'qa')).toEqual({ branched: true, roundsGateId: 'rounds', rows: [
      { edgeId: 'pass', whens: ['pass'], targetId: 'summary' },
      { edgeId: 'blocked', whens: ['blocked'], targetId: 'stopBlocked' },
      { edgeId: 'retry', whens: ['fail', 'retry'], targetId: 'fix' },
      { edgeId: 'over', whens: ['fail', 'over'], targetId: 'stopRounds' },
    ] });
  });

  it('khối một đường ra', () => expect(routesFrom(aFlow(), 'translate')).toEqual(
    { branched: false, roundsGateId: null, rows: [{ edgeId: 'f2', whens: [], targetId: 'qa' }] }));

  it('điều kiện chọn được theo loại dây', () => {
    expect(conditionsFor(aFlow(), RULES, 'pass')).toEqual(['pass', 'fail', 'blocked']);
    expect(conditionsFor(aFlow(), RULES, 'retry')).toEqual(['retry', 'over']);
    expect(conditionsFor(aFlow(), RULES, 'f2')).toEqual([]);
  });

  it('ô rẽ nhánh nối vòng vào nhau không treo', () => {
    const graph = patchEdge(aFlow(), 'retry', { target: 'result' });
    expect(routesFrom(graph, 'result').rows.length).toBeGreaterThan(0);
  });

  it('khối vẫn rẽ nhánh khi chỉ còn một kết quả được nối', () => {
    const graph = dropEdge(dropEdge(aFlow(), 'fail'), 'blocked');
    expect(routesFrom(graph, 'qa')).toMatchObject({ branched: true, rows: [{ edgeId: 'pass' }] });
  });

  it('hai dây ra trực tiếp không được xem là rẽ nhánh', () => {
    const graph = addEdge(aFlow(), 'extra', 'translate', 'done');
    expect(routesFrom(graph, 'translate').branched).toBe(false);
  });
});
