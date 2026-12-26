import { describe, expect, it } from 'vitest';
import { APP_MODULES } from './app-modules.config';

describe('APP_MODULES', () => {
  const tradeBot = APP_MODULES.find((m) => m.id === 'tradeBot');

  it('Trade Bot chia theo việc làm: theo dõi, nghiên cứu, hệ thống (gập sẵn)', () => {
    expect(tradeBot?.groups.map((g) => [g.id, !!g.defaultClosed, g.items.map((i) => i.id.split('.')[1])])).toEqual([
      ['monitor', false, ['setups', 'discussions', 'signals']],
      ['research', false, ['experiments', 'rules', 'chart']],
      ['tradeBotSystem', true, ['aiJobs', 'instruments', 'operations']],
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

  describe('jobScheduler', () => {
    const job = APP_MODULES.find((m) => m.id === 'jobScheduler');

    it('có mục Danh mục service yêu cầu JOB_SCHEDULER_READ', () => {
      const item = job?.groups.flatMap((g) => g.items).find((i) => i.id === 'jobScheduler.services');
      expect(item).toMatchObject({ label: 'jobScheduler.nav.services', route: '/job-scheduler/services', permissions: ['JOB_SCHEDULER_READ'] });
    });

    it('route nằm dưới rootRoute và id duy nhất toàn cục', () => {
      for (const item of job?.groups.flatMap((g) => g.items) ?? []) expect(item.route.startsWith(job?.rootRoute ?? '#')).toBe(true);
      const ids = APP_MODULES.flatMap((m) => m.groups.flatMap((g) => g.items.map((i) => i.id)));
      expect(new Set(ids).size).toBe(ids.length);
    });
  });

  describe('novelTranslate', () => {
    const novel = APP_MODULES.find((m) => m.id === 'novelTranslate');

    it('mở được danh sách tiểu thuyết và tìm nguồn truyện từ menu, cần NOVEL_TRANSLATE_READ', () => {
      expect(novel).toMatchObject({ label: 'novelTranslate.nav.module', rootRoute: '/novel-translate' });
      expect(novel?.groups.flatMap((g) => g.items).map((i) => [i.label, i.route, i.permissions])).toEqual([
        ['novelTranslate.nav.novels', '/novel-translate/novels', ['NOVEL_TRANSLATE_READ']],
        ['novelTranslate.sourceSearch.title', '/novel-translate/source-search', ['NOVEL_TRANSLATE_READ']],
      ]);
    });
  });

  describe('workflow', () => {
    const workflow = APP_MODULES.find((module) => module.id === 'workflow');

    it('adds Luồng under /workflow with AI_AGENT_READ', () => {
      expect(workflow).toMatchObject({
        icon: 'flow',
        rootRoute: '/workflow',
      });
      expect(workflow?.groups.flatMap((group) => group.items)).toContainEqual(
        expect.objectContaining({
          label: 'workflow.nav.flows',
          route: '/workflow/flows',
          permissions: ['AI_AGENT_READ'],
        }),
      );
    });

    it('keeps workflow module and menu item ids unique', () => {
      const modules = APP_MODULES.map((module) => module.id);
      const itemIds = APP_MODULES.flatMap((module) => module.groups.flatMap((group) => group.items.map((item) => item.id)));

      expect(new Set(modules).size).toBe(modules.length);
      expect(new Set(itemIds).size).toBe(itemIds.length);
    });
  });

  describe('aiAgent', () => {
    it('provider accounts menu item requires AI_SDK_ACCOUNT_MANAGE', () => {
      const aiAgent = APP_MODULES.find((module) => module.id === 'aiAgent');
      const accountItem = aiAgent?.groups.flatMap((group) => group.items).find((item) => item.id === 'aiAgent.providerAccounts');
      expect(accountItem).toMatchObject({
        label: 'aiAgent.nav.providerAccounts', route: '/ai-agent/provider-accounts', permissions: ['AI_SDK_ACCOUNT_MANAGE'],
      });
    });
  });
});
