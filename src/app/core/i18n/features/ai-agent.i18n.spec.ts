import { describe, expect, it } from 'vitest';
import translations from './ai-agent.i18n.json';

describe('aiAgent i18n', () => {
  it('vi and en have the same key set', () => {
    expect(Object.keys(translations.vi).sort()).toEqual(Object.keys(translations.en).sort());
  });
});
