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

  it('localizes the workflow provider/model controls in every language', () => {
    const vi = translations.vi as Record<string, string>;
    const en = translations.en as Record<string, string>;
    for (const key of [
      'workflow.properties.provider',
      'workflow.properties.model',
      'workflow.properties.noModelsAvailable',
      'workflow.providers.claude',
      'workflow.providers.codex',
      'workflow.providers.agy',
    ]) {
      expect(vi[key]).toBeTruthy();
      expect(en[key]).toBeTruthy();
    }
  });

  it('includes localized diagram import recovery messages', () => {
    expect(translations.vi['workflow.editor.importFailed.title']).toBe('Không mở được sơ đồ này');
    expect(translations.vi['workflow.editor.importFailed.draft']).toBe(
      'Bản nháp bị hỏng. Bấm Bỏ nháp để quay về bản đang chạy.',
    );
    expect(translations.vi['workflow.editor.importFailed.phoneDraft']).toBe(
      'Bản nháp bị hỏng. Hãy mở luồng trên máy tính để bỏ nháp và quay về bản đang chạy.',
    );
    expect(translations.vi['workflow.editor.importFailed.published']).toBe(
      'Tải lại trang; nếu vẫn lỗi thì xem file BPMN để kiểm tra.',
    );
    expect(translations.en['workflow.editor.importFailed.title']).toBe(
      'Could not open this diagram',
    );
    expect(translations.en['workflow.editor.importFailed.draft']).toBeTruthy();
    expect(translations.en['workflow.editor.importFailed.phoneDraft']).toBeTruthy();
    expect(translations.en['workflow.editor.importFailed.published']).toBeTruthy();
  });

  it('includes bilingual run timeline and diagram labels', () => {
    const vi = translations.vi as Record<string, string>;
    const en = translations.en as Record<string, string>;
    for (const key of [
      'workflow.runs.title',
      'workflow.runs.tab.timeline',
      'workflow.runs.tab.diagram',
      'workflow.runs.stepState.FAILED',
      'workflow.runs.stepState.WAIT_FINISHED',
      'workflow.runs.note.model',
      'workflow.runs.note.startedAt',
      'workflow.runs.note.endedAt',
      'workflow.runs.note.errorMessage',
      'workflow.runs.note.waitReason',
      'workflow.runs.diagramUnavailable',
    ]) {
      expect(vi[key]).toBeTruthy();
      expect(en[key]).toBeTruthy();
    }
  });

  it('includes bilingual AI result drawer labels', () => {
    const vi = translations.vi as Record<string, string>;
    const en = translations.en as Record<string, string>;
    for (const key of [
      'workflow.runs.aiResult.open',
      'workflow.runs.aiResult.tab.result',
      'workflow.runs.aiResult.tab.prompt',
      'workflow.runs.aiResult.tab.json',
      'workflow.runs.aiResult.expired',
      'workflow.runs.aiResult.running',
      'workflow.runs.aiResult.notSaved',
      'workflow.runs.aiResult.copyPrompt',
      'workflow.runs.aiResult.showMore',
      'workflow.runs.aiResult.field',
      'workflow.runs.aiResult.value',
      'workflow.runs.aiResult.severity.BLOCKER',
      'workflow.runs.aiResult.severity.MAJOR',
      'workflow.runs.aiResult.severity.MINOR',
    ]) {
      expect(vi[key]).toBeTruthy();
      expect(en[key]).toBeTruthy();
    }
    expect(
      Object.keys(vi)
        .filter((key) => key.startsWith('workflow.runs.aiResult.'))
        .sort(),
    ).toEqual(
      Object.keys(en)
        .filter((key) => key.startsWith('workflow.runs.aiResult.'))
        .sort(),
    );
  });

  it('translates the backend STOPPED run status in both languages', () => {
    expect(translations.vi['workflow.runs.status.STOPPED']).toBe('Đã dừng');
    expect(translations.en['workflow.runs.status.STOPPED']).toBe('Stopped');
  });

  it('labels finished waits in both languages', () => {
    expect(translations.vi['workflow.runs.stepState.WAIT_FINISHED']).toBe('Đã chờ xong');
    expect(translations.en['workflow.runs.stepState.WAIT_FINISHED']).toBe('Wait finished');
  });

  it('translates every run and wait reason without exposing enum codes', () => {
    const vi = translations.vi as Record<string, string>;
    const en = translations.en as Record<string, string>;
    const reasons = [
      'COMPLETED',
      'BLOCKED',
      'ROUNDS_EXCEEDED',
      'FLOW_STOP',
      'PROVIDER_STOP',
      'AI_ERROR',
      'AI_TIMEOUT',
      'UNUSABLE_RESULT',
      'PROVIDER_UNREACHABLE',
      'ENGINE_ERROR',
      'USER_CANCELLED',
    ];
    const waitReasons = ['MODEL_UNAVAILABLE', 'AI_RETRY'];
    const errorCodes = [
      'SERVICE_RESTARTED',
      'CANCELLED',
      'TIMEOUT',
      'PROVIDER_OVERLOADED',
      'NETWORK_ERROR',
      'CONTEXT_TOO_LONG',
      'MCP_ERROR',
      'MODEL_ERROR',
      'CLI_ERROR',
      'OUTPUT_SCHEMA_INVALID',
      'TASK_ERROR',
    ];

    for (const reason of reasons) {
      expect(vi[`workflow.runs.reason.${reason}`]).toBeTruthy();
      expect(en[`workflow.runs.reason.${reason}`]).toBeTruthy();
    }
    for (const reason of waitReasons) {
      expect(vi[`workflow.runs.waitReason.${reason}`]).toBeTruthy();
      expect(en[`workflow.runs.waitReason.${reason}`]).toBeTruthy();
    }
    for (const code of errorCodes) {
      expect(vi[`workflow.runs.error.${code}`]).toBeTruthy();
      expect(en[`workflow.runs.error.${code}`]).toBeTruthy();
    }
    expect(vi['workflow.runs.reason.UNKNOWN']).toBeTruthy();
    expect(en['workflow.runs.reason.UNKNOWN']).toBeTruthy();
    expect(vi['workflow.runs.waitReason.UNKNOWN']).toBeTruthy();
    expect(en['workflow.runs.waitReason.UNKNOWN']).toBeTruthy();
    expect(vi['workflow.runs.error.UNKNOWN']).toBeTruthy();
    expect(en['workflow.runs.error.UNKNOWN']).toBeTruthy();
  });

  it('labels user-cancelled runs in both languages', () => {
    expect(translations.vi['workflow.runs.reason.USER_CANCELLED']).toBe('Người dùng huỷ');
    expect(translations.en['workflow.runs.reason.USER_CANCELLED']).toBe('Cancelled by user');
  });

  it('translates review outcomes and unknown outcomes', () => {
    expect(translations.vi['workflow.runs.outcome.success']).toBe('Đạt');
    expect(translations.en['workflow.runs.outcome.success']).toBe('Passed');
    expect(translations.vi['workflow.runs.outcome.fail']).toBe('Chưa đạt');
    expect(translations.en['workflow.runs.outcome.fail']).toBe('Not passed');
    expect(translations.vi['workflow.runs.outcome.UNKNOWN']).toBe('Kết quả không xác định');
    expect(translations.en['workflow.runs.outcome.UNKNOWN']).toBe('Unknown outcome');
  });

  it('provides bilingual labels for timeline totals and error filtering', () => {
    const vi = translations.vi as Record<string, string>;
    const en = translations.en as Record<string, string>;
    for (const key of [
      'workflow.runs.workingTime',
      'workflow.runs.waitingTime',
      'workflow.runs.totalTime',
      'workflow.runs.errorCount',
      'workflow.runs.onlyErrorsAndWaits',
      'workflow.runs.attemptLabel',
    ]) {
      expect(vi[key]).toBeTruthy();
      expect(en[key]).toBeTruthy();
    }
  });

  it('UT-10 AC-04/05 includes bilingual AI token labels and empty states', () => {
    const vi = translations.vi as Record<string, string>;
    const en = translations.en as Record<string, string>;
    for (const key of [
      'workflow.runs.token.total',
      'workflow.runs.token.input',
      'workflow.runs.token.output',
      'workflow.runs.token.cachedInput',
      'workflow.runs.token.calls',
      'workflow.runs.token.none',
      'workflow.runs.token.unavailable',
      'workflow.runs.token.running',
    ]) {
      expect(vi[key]).toBeTruthy();
      expect(en[key]).toBeTruthy();
    }
  });
});
