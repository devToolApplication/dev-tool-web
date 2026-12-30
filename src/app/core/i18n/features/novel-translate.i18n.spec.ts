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

  it('includes bilingual chapter run-history labels', () => {
    const vi = translations.vi as Record<string, string>;
    const en = translations.en as Record<string, string>;
    for (const key of [
      'novelTranslate.runHistory.open',
      'novelTranslate.runHistory.title',
      'novelTranslate.runHistory.viewTimeline',
      'novelTranslate.runHistory.empty.description',
      'novelTranslate.runHistory.cancel',
      'novelTranslate.runHistory.cancelSent',
      'novelTranslate.stopAll.action',
      'novelTranslate.stopAll.failedCount',
    ]) {
      expect(vi[key]).toBeTruthy();
      expect(en[key]).toBeTruthy();
    }
  });

  it('has NOT_CHECKED translations for chapter and batch review prompts', () => {
    expect(translations.vi['novelTranslate.chapters.reason.NOT_CHECKED']).toBe('Chưa chấm');
    expect(translations.en['novelTranslate.chapters.reason.NOT_CHECKED']).toBe('Not reviewed');
    expect(translations.vi['novelTranslate.todo.list.NOT_CHECKED']).toBe(
      'Đọc rồi duyệt hoặc dịch lại',
    );
    expect(translations.en['novelTranslate.todo.list.NOT_CHECKED']).toBe(
      'Read it, then approve or retranslate',
    );
    expect(translations.vi['novelTranslate.todo.reading.NOT_CHECKED']).toBe(
      'Chưa chấm. Đọc rồi duyệt hoặc dịch lại.',
    );
    expect(translations.en['novelTranslate.todo.reading.NOT_CHECKED']).toBe(
      'Not reviewed. Read it, then approve or retranslate.',
    );
    expect(translations.vi['novelTranslate.batch.reason.NOT_CHECKED']).toBe('Chưa chấm');
    expect(translations.en['novelTranslate.batch.reason.NOT_CHECKED']).toBe('Not reviewed');
  });

  it('has localized labels for rerunning terms and the new batch step', () => {
    const vi = translations.vi as Record<string, string>;
    const en = translations.en as Record<string, string>;
    expect(vi['novelTranslate.reading.rerunTerms']).toBe('Chạy lại thuật ngữ và tóm tắt');
    expect(en['novelTranslate.reading.rerunTerms']).toBe('Re-run terms and summary');
    expect(vi['novelTranslate.batch.step.TERMS']).toBe('đang làm Thuật ngữ và tóm tắt');
    expect(en['novelTranslate.batch.step.TERMS']).toBe('is updating terms and summary');
  });
});
