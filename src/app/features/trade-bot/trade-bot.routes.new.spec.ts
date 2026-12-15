import { describe, expect, it } from 'vitest';
import { tradeBotRoutes } from './trade-bot.routes';

describe('route setups/new', () => {
  const idx = (p: string) => tradeBotRoutes.findIndex((r) => r.path === p);

  it('có guard quyền ghi và đứng trước setups/:code', () => {
    const i = idx('setups/new');
    expect(i).toBeGreaterThan(-1);
    expect(i).toBeLessThan(idx('setups/:code'));
    expect(tradeBotRoutes[i].data?.['permissions']).toEqual(['TRADE_BOT_CONFIG_WRITE']);
    expect(tradeBotRoutes[i].canDeactivate).toHaveLength(1);
  });
});
