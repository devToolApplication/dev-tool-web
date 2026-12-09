import { describe, expect, it } from 'vitest';
import translations from '../../core/i18n/features/trade-bot.i18n.json';

describe('trade-bot i18n', () => {
  it('vi và en cùng tập key', () => {
    expect(Object.keys(translations.vi).sort()).toEqual(Object.keys(translations.en).sort());
  });

  it('có đủ nhãn cho 10 mục menu và 4 nhóm', () => {
    for (const k of ['setups', 'discussions', 'chart', 'signals', 'compare', 'experiments', 'rules', 'instruments', 'operations', 'aiJobs']) {
      expect(translations.vi).toHaveProperty(`tradeBot.nav.${k}`);
    }
    for (const g of ['pinned', 'analysis', 'research', 'system']) {
      expect(translations.vi).toHaveProperty(`tradeBot.nav.group.${g}`);
    }
  });
});
