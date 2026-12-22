import translations from './notification.i18n.json';

describe('notification i18n', () => {
  it('vi và en cùng bộ key, cùng tham số', () => {
    expect(Object.keys(translations.vi).sort()).toEqual(Object.keys(translations.en).sort());
    const params = (text: string) => (text.match(/\{\w+\}/g) ?? []).sort();
    const en: Record<string, string> = translations.en;
    for (const [key, text] of Object.entries(translations.vi)) {
      expect(params(text), key).toEqual(params(en[key] ?? ''));
    }
  });
});
