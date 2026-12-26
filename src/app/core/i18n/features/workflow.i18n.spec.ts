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

  it('includes localized diagram import recovery messages', () => {
    expect(translations.vi['workflow.editor.importFailed.title']).toBe('Không mở được sơ đồ này');
    expect(translations.vi['workflow.editor.importFailed.draft']).toBe('Bản nháp bị hỏng. Bấm Bỏ nháp để quay về bản đang chạy.');
    expect(translations.vi['workflow.editor.importFailed.phoneDraft'])
      .toBe('Bản nháp bị hỏng. Hãy mở luồng trên máy tính để bỏ nháp và quay về bản đang chạy.');
    expect(translations.vi['workflow.editor.importFailed.published'])
      .toBe('Tải lại trang; nếu vẫn lỗi thì xem file BPMN để kiểm tra.');
    expect(translations.en['workflow.editor.importFailed.title']).toBe('Could not open this diagram');
    expect(translations.en['workflow.editor.importFailed.draft']).toBeTruthy();
    expect(translations.en['workflow.editor.importFailed.phoneDraft']).toBeTruthy();
    expect(translations.en['workflow.editor.importFailed.published']).toBeTruthy();
  });
});
