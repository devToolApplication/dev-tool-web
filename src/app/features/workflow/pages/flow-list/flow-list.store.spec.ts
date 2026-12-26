import { HttpErrorResponse } from '@angular/common/http';
import { TestBed } from '@angular/core/testing';
import { Subject, of, throwError } from 'rxjs';
import { describe, expect, it, vi } from 'vitest';
import { WorkflowApi } from '../../api/workflow-api';
import type { FlowSummaryDto } from '../../models/workflow.dto';
import { FlowListStore } from './flow-list.store';

const flow: FlowSummaryDto = {
  key: 'translation.chapter',
  name: 'Dịch một chương',
  publishedVersion: 2,
  hasDraft: true,
  updatedAt: '2026-12-26T10:00:00Z',
};

function setup(api: Partial<Record<keyof WorkflowApi, unknown>>) {
  TestBed.resetTestingModule();
  TestBed.configureTestingModule({
    providers: [FlowListStore, { provide: WorkflowApi, useValue: api }],
  });
  return TestBed.inject(FlowListStore);
}

describe('FlowListStore', () => {
  it('exposes loading while flows are being fetched, then stores the response', () => {
    const response = new Subject<readonly FlowSummaryDto[]>();
    const store = setup({ listFlows: vi.fn().mockReturnValue(response), isDemo: true });

    store.load();
    expect(store.loading()).toBe(true);

    response.next([flow]);
    response.complete();
    expect(store.loading()).toBe(false);
    expect(store.rows()).toEqual([flow]);
    expect(store.error()).toBeNull();
  });

  it('stores returned flows', () => {
    const store = setup({ listFlows: vi.fn().mockReturnValue(of([flow])), isDemo: true });

    store.load();

    expect(store.rows()).toEqual([flow]);
    expect(store.loading()).toBe(false);
  });

  it('keeps the backend errorMessage instead of replacing an API failure with an empty list', () => {
    const error = new HttpErrorResponse({ status: 503, error: { errorMessage: 'Flow service unavailable' } });
    const listFlows = vi.fn()
      .mockReturnValueOnce(of([flow]))
      .mockReturnValueOnce(throwError(() => error));
    const store = setup({ listFlows, isDemo: false });

    store.load();
    store.load();

    expect(store.error()).toBe('Flow service unavailable');
    expect(store.rows()).toEqual([flow]);
    expect(store.loading()).toBe(false);
  });
});
