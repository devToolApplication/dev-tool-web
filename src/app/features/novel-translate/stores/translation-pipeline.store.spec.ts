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

  it('stops polling once every job in the pipeline is terminal', () => {
    const getStatus = vi
      .fn()
      .mockReturnValueOnce(of(status([{ workflow: 'TRANSLATE', status: 'RUNNING' }])))
      .mockReturnValueOnce(of(status([{ workflow: 'TRANSLATE', status: 'PASSED' }])));
    const { store } = setup({ translate: vi.fn().mockReturnValue(of({ pipelineId: 'p1' })), getStatus });
    store.trigger('n1', '000001');
    vi.advanceTimersByTime(POLL_INTERVAL_MS * 3);
    expect(getStatus).toHaveBeenCalledTimes(2);
  });
});
