import { describe, expect, it } from 'vitest';
import { APP_MODULES } from './app-modules.config';

describe('APP_MODULES', () => {
  const tradeBot = APP_MODULES.find((m) => m.id === 'tradeBot');

  it('Trade Bot có 4 nhóm, 10 mục đúng thứ tự', () => {
    expect(tradeBot?.groups.map((g) => g.id)).toEqual(['pinned', 'analysis', 'research', 'system']);
    expect(tradeBot?.groups.flatMap((g) => g.items.map((i) => i.id.split('.')[1]))).toEqual([
      'setups', 'discussions', 'chart', 'signals', 'compare', 'experiments', 'rules', 'instruments', 'operations', 'aiJobs',
    ]);
  });

  it('operations yêu cầu TRADE_BOT_RUNTIME_OPERATE, còn lại TRADE_BOT_READ', () => {
    const items = tradeBot?.groups.flatMap((g) => g.items) ?? [];
    for (const item of items) {
      expect(item.permissions).toEqual(
        item.id === 'tradeBot.operations' ? ['TRADE_BOT_RUNTIME_OPERATE'] : ['TRADE_BOT_READ'],
      );
    }
  });

  it('id duy nhất và route nằm dưới rootRoute', () => {
    const items = tradeBot?.groups.flatMap((g) => g.items) ?? [];
    expect(new Set(items.map((i) => i.id)).size).toBe(items.length);
    for (const item of items) expect(item.route.startsWith(tradeBot?.rootRoute ?? '#')).toBe(true);
  });
});
