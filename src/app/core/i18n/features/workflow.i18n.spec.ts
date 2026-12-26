import { describe, expect, it } from 'vitest';
import translations from './workflow.i18n.json';

describe('workflow translations', () => {
  it('keeps the same workflow keys in vi and en', () => {
    expect(Object.keys(translations.vi).sort()).toEqual(Object.keys(translations.en).sort());
    expect(Object.keys(translations.vi).length).toBeGreaterThan(0);
  });

  it('prefixes every key with workflow.', () => {
    for (const key of Object.keys(translations.vi)) {
      expect(key.startsWith('workflow.')).toBe(true);
    }
  });

  it('includes the flow-list labels and demo notice', () => {
    for (const key of [
      'workflow.nav.module',
      'workflow.nav.flows',
      'workflow.flows.title',
      'workflow.flows.columns.name',
      'workflow.flows.columns.publishedVersion',
      'workflow.flows.columns.draft',
      'workflow.flows.columns.updatedAt',
      'workflow.demo.notice',
    ]) {
      expect(translations.vi).toHaveProperty(key);
      expect(translations.en).toHaveProperty(key);
    }
    expect(translations.vi['workflow.nav.flows']).toBe('Luồng');
    expect(translations.vi['workflow.demo.notice']).toBe('Bản thử, chưa chạy thật');
  });
});
