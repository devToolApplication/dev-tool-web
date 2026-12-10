import { describe, expect, it } from 'vitest';
import translations from '../../core/i18n/features/settings.i18n.json';

describe('settings i18n', () => {
  it('vi và en cùng tập key', () => {
    expect(Object.keys(translations.vi).sort()).toEqual(Object.keys(translations.en).sort());
  });

  it('mọi key có nội dung ở cả hai ngôn ngữ', () => {
    for (const lang of [translations.vi, translations.en] as Record<string, string>[]) {
      for (const [key, value] of Object.entries(lang)) {
        expect(value.trim(), key).not.toBe('');
      }
    }
  });
});
