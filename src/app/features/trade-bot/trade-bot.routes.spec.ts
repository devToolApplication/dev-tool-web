import { describe, expect, it } from 'vitest';
import { permissionGuard } from '@core/auth/permission.guard';
import { TRADE_BOT_ROUTES } from './trade-bot.constants';
import { tradeBotRoutes } from './trade-bot.routes';

describe('tradeBotRoutes', () => {
  it('"" chuyển sang setups', () => {
    const root = tradeBotRoutes.find((r) => r.path === '');
    expect(root?.redirectTo).toBe('setups');
  });

  it('mọi route con (trừ gốc) có permissionGuard và danh sách quyền', () => {
    for (const r of tradeBotRoutes.filter((x) => x.path !== '')) {
      expect(r.canActivate, r.path).toContain(permissionGuard);
      expect((r.data?.['permissions'] as string[]).length, r.path).toBeGreaterThan(0);
    }
  });

  it('operations cần TRADE_BOT_RUNTIME_OPERATE', () => {
    const r = tradeBotRoutes.find((x) => x.path === 'operations');
    expect(r?.data?.['permissions']).toEqual(['TRADE_BOT_RUNTIME_OPERATE']);
  });

  it('runs/compare đứng trước runs/:runId', () => {
    const paths = tradeBotRoutes.map((r) => r.path);
    expect(paths.indexOf('runs/compare')).toBeLessThan(paths.indexOf('runs/:runId'));
  });
});

describe('TRADE_BOT_ROUTES', () => {
  it('sinh đường dẫn và mã hoá tham số', () => {
    expect(TRADE_BOT_ROUTES.setup('BRK V3')).toBe('/trade-bot/setups/BRK%20V3');
    expect(TRADE_BOT_ROUTES.run('r1', { thread: 't1' })).toEqual({ path: '/trade-bot/runs/r1', queryParams: { thread: 't1' } });
    expect(TRADE_BOT_ROUTES.run('r1').queryParams).toBeNull();
    expect(TRADE_BOT_ROUTES.compare('a', 'b')).toEqual({ path: '/trade-bot/runs/compare', queryParams: { a: 'a', b: 'b' } });
    expect(TRADE_BOT_ROUTES.rulePreview('R1')).toBe('/trade-bot/rules/R1/preview');
  });
});
