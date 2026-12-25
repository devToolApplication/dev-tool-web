import { describe, expect, it } from 'vitest';
import translations from '../../core/i18n/features/ai-agent.i18n.json';

describe('AI Agent i18n', () => {
  it('mọi key có nội dung ở cả vi và en', () => {
    expect(Object.keys(translations.vi).sort()).toEqual(Object.keys(translations.en).sort());
    for (const language of [translations.vi, translations.en]) {
      for (const [key, value] of Object.entries(language)) expect(value.trim(), key).not.toBe('');
    }
  });
});
