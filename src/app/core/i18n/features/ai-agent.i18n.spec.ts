import { describe, expect, it } from 'vitest';
import translations from './ai-agent.i18n.json';

describe('aiAgent i18n', () => {
  it('vi and en have the same key set', () => {
    expect(Object.keys(translations.vi).sort()).toEqual(Object.keys(translations.en).sort());
    expect(translations.vi['aiAgent.nav.providerAccounts']).toBe('Tài khoản provider');
    expect(translations.vi['aiAgent.providerAccounts.title']).toBeTruthy();
    expect(translations.en['aiAgent.providerAccounts.title']).toBeTruthy();
    expect(translations.vi['aiAgent.login.otherAccount']).toBeTruthy();
    expect(translations.en['aiAgent.login.otherAccount']).toBeTruthy();
  });
});
