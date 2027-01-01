import { describe, expect, it } from 'vitest';
import translations from '../../core/i18n/features/trade-bot.i18n.json';

describe('trade-bot i18n', () => {
  it('vi và en cùng tập key', () => {
    expect(Object.keys(translations.vi).sort()).toEqual(Object.keys(translations.en).sort());
  });

  it('có đủ nhãn cho 10 màn và 3 nhóm menu', () => {
    for (const k of ['setups', 'discussions', 'chart', 'signals', 'compare', 'experiments', 'rules', 'instruments', 'operations', 'aiJobs']) {
      expect(translations.vi).toHaveProperty(`tradeBot.nav.${k}`);
    }
    for (const g of ['monitor', 'research', 'system']) {
      expect(translations.vi).toHaveProperty(`tradeBot.nav.group.${g}`);
    }
  });

  it('có bản dịch vi/en cho đủ ba mức grade tín hiệu', () => {
    const vi = translations.vi as Record<string, string>;
    const en = translations.en as Record<string, string>;
    expect(vi['tradeBot.signals.grade.STRONG']).toBe('Mạnh');
    expect(vi['tradeBot.signals.grade.NORMAL']).toBe('Trung bình');
    expect(vi['tradeBot.signals.grade.WEAK']).toBe('Yếu');
    expect(en['tradeBot.signals.grade.STRONG']).toBe('Strong');
    expect(en['tradeBot.signals.grade.NORMAL']).toBe('Normal');
    expect(en['tradeBot.signals.grade.WEAK']).toBe('Weak');
  });
});
