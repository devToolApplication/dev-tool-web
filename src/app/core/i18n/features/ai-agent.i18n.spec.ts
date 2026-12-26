import { describe, expect, it } from 'vitest';
import translations from './ai-agent.i18n.json';

describe('aiAgent i18n', () => {
  it('vi and en have the same key set', () => {
    const vi = translations.vi as Record<string, string>;
    const en = translations.en as Record<string, string>;
    expect(Object.keys(vi).sort()).toEqual(Object.keys(en).sort());
    expect(vi['aiAgent.login.otherAccount']).toBeTruthy();
    expect(en['aiAgent.login.otherAccount']).toBeTruthy();
    expect(vi['aiAgent.providerAccounts.title']).toBeTruthy();
    expect(en['aiAgent.providerAccounts.title']).toBeTruthy();
  });
});
