import { describe, expect, it } from 'vitest';
import translations from './novel-translate.i18n.json';

describe('novel-translate translations', () => {
  it('has the same keys in vi and en', () => {
    expect(Object.keys(translations.en).sort()).toEqual(Object.keys(translations.vi).sort());
  });

  it('has a text for every key the publishing tab builds from a value', () => {
    for (const key of [
      'novelTranslate.publish.status.ONGOING',
      'novelTranslate.publish.status.COMPLETED',
      'novelTranslate.publish.stop.NOT_APPROVED',
      'novelTranslate.publish.stop.MISSING',
      'novelTranslate.publish.stop.EMPTY',
    ]) {
      expect(translations.vi).toHaveProperty([key]);
    }
  });
});
