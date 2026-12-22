import { TestBed } from '@angular/core/testing';
import { of, delay } from 'rxjs';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { TranslationPipelineApiService } from '../api/translation-pipeline-api.service';
import type { PipelineStatus } from '../models/pipeline.model';
import { POLL_INTERVAL_MS, TranslationPipelineStore } from './translation-pipeline.store';

function setup(api: Partial<Record<keyof TranslationPipelineApiService, unknown>>) {
  TestBed.configureTestingModule({
    providers: [TranslationPipelineStore, { provide: TranslationPipelineApiService, useValue: api }],
  });
  return { store: TestBed.inject(TranslationPipelineStore) };
}

const status = (jobs: PipelineStatus['jobs']): PipelineStatus => ({ pipelineId: 'p1', jobs });

describe('TranslationPipelineStore', () => {
  beforeEach(() => {
    vi.useFakeTimers();
  });

  afterEach(() => {
    vi.useRealTimers();
  });

  it('trigger() called twice before the first resolves only issues one HTTP call', () => {
    const translate = vi.fn().mockReturnValue(of({ pipelineId: 'p1' }).pipe(delay(10)));
    const getStatus = vi.fn().mockReturnValue(of(status([])));
    const { store } = setup({ translate, getStatus });
    store.trigger('n1', '000001');
    store.trigger('n1', '000001');
    expect(translate).toHaveBeenCalledTimes(1);
    vi.advanceTimersByTime(10);
  });

  it('stops only after two terminal readings in a row, because the next job may not exist yet', () => {
    const translateDone = status([{ workflow: 'TRANSLATE', status: 'PASSED' }]);
    const getStatus = vi
      .fn()
      .mockReturnValueOnce(of(translateDone))
      .mockReturnValueOnce(of(status([{ workflow: 'TRANSLATE', status: 'PASSED' }, { workflow: 'QA', status: 'RUNNING' }])))
      .mockReturnValue(of(status([{ workflow: 'QA', status: 'PASSED' }])));
    const { store } = setup({ translate: vi.fn().mockReturnValue(of({ pipelineId: 'p1' })), getStatus });
    store.trigger('n1', '000001');
    vi.advanceTimersByTime(POLL_INTERVAL_MS * 2);
    expect(store.finished()).toBe(0);
    vi.advanceTimersByTime(POLL_INTERVAL_MS * 5);
    expect(getStatus).toHaveBeenCalledTimes(4);
    expect(store.finished()).toBe(1);
  });
});
