import { HttpErrorResponse } from '@angular/common/http';
import { TestBed } from '@angular/core/testing';
import { Subject, defer, delay, of, throwError } from 'rxjs';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { ResourceRefreshService } from '@core/notifications/resource-refresh.service';
import type { ToolEvent } from '@core/notifications/tool-event.model';
import { TranslationPipelineApiService } from '../api/translation-pipeline-api.service';
import type { PipelineStatus } from '../models/pipeline.model';
import { TranslationPipelineStore } from './translation-pipeline.store';

const status = (jobs: PipelineStatus['jobs']): PipelineStatus => ({ pipelineId: 'p1', jobs });
const running = status([{ workflow: 'QA', status: 'RUNNING' }]);
const terminal = status([{ workflow: 'QA', status: 'PASSED' }]);
const event = (type: string): ToolEvent => ({
  eventId: type,
  type,
  resource: { kind: 'translation.pipeline', id: 'p1' },
});

function setup(getStatus = vi.fn().mockReturnValue(of(running))) {
  const batches = new Subject<readonly ToolEvent[]>();
  let watched: { kind: string; id?: () => string | null } | null = null;
  let subscribedBeforeFirstRead = false;
  const watch = vi.fn((kind: string, id?: () => string | null) => {
    watched = { kind, id };
    subscribedBeforeFirstRead = getStatus.mock.calls.length === 0;
    return batches;
  });
  const translate = vi.fn().mockReturnValue(of({ pipelineId: 'p1' }));
  const retryWaiting = vi.fn().mockReturnValue(of(undefined));
  const stopWaiting = vi.fn().mockReturnValue(of(undefined));
  const cancelRun = vi.fn().mockReturnValue(of(undefined));
  const stopNovel = vi.fn().mockReturnValue(of({ dequeued: 1, cancelled: 2, failed: 0 }));
  TestBed.configureTestingModule({
    providers: [
      TranslationPipelineStore,
      {
        provide: TranslationPipelineApiService,
        useValue: { translate, getStatus, retryWaiting, stopWaiting, cancelRun, stopNovel },
      },
      { provide: ResourceRefreshService, useValue: { watch } },
    ],
  });
  const store = TestBed.inject(TranslationPipelineStore);
  return {
    store,
    batches,
    getStatus,
    translate,
    retryWaiting,
    stopWaiting,
    cancelRun,
    stopNovel,
    watched: () => watched,
    early: () => subscribedBeforeFirstRead,
  };
}

describe('TranslationPipelineStore', () => {
  beforeEach(() => vi.useFakeTimers());
  afterEach(() => vi.useRealTimers());

  it('trigger() called twice before the first resolves only issues one HTTP call', () => {
    const t = setup();
    t.translate.mockReturnValue(of({ pipelineId: 'p1' }).pipe(delay(10)));
    t.store.trigger('n1', '000001');
    t.store.trigger('n1', '000001');
    expect(t.translate).toHaveBeenCalledTimes(1);
    vi.advanceTimersByTime(10);
  });

  it('retries a waiting chapter and reloads chapter status after success', async () => {
    const t = setup();

    await t.store.retryWaiting('n1', 'c1');

    expect(t.retryWaiting).toHaveBeenCalledWith('n1', 'c1');
    expect(t.store.finished()).toBe(1);
  });

  it('stops a waiting chapter and reloads chapter status after success', async () => {
    const t = setup();

    await t.store.stopWaiting('n1', 'c1');

    expect(t.stopWaiting).toHaveBeenCalledWith('n1', 'c1');
    expect(t.store.finished()).toBe(1);
  });

  it('cancels a workflow run and returns the novel stop counts', async () => {
    const t = setup();

    await t.store.cancelRun('n1', 'r1');
    await expect(t.store.stopNovel('n1')).resolves.toEqual({ dequeued: 1, cancelled: 2, failed: 0 });

    expect(t.cancelRun).toHaveBeenCalledWith('n1', 'r1');
    expect(t.stopNovel).toHaveBeenCalledWith('n1');
  });

  it('releases the waiting action when the API fails', async () => {
    const t = setup();
    t.retryWaiting.mockReturnValue(throwError(() => new Error('unavailable')));

    await expect(t.store.retryWaiting('n1', 'c1')).rejects.toThrow('unavailable');

    expect(t.store.waitingActionChapterId()).toBeNull();
    expect(t.store.finished()).toBe(0);
  });

  it('đăng ký sự kiện trước lần đọc đầu; không polling', () => {
    const t = setup();
    t.store.trigger('n1', '000001');
    expect(t.early()).toBe(true);
    expect(t.watched()?.kind).toBe('translation.pipeline');
    expect(t.watched()?.id?.()).toBe('p1');
    vi.advanceTimersByTime(60_000);
    expect(t.getStatus).toHaveBeenCalledTimes(1);
  });

  it('mỗi lô sự kiện đọc trạng thái một lần; lô changed thấy mọi job xong chưa phải là kết thúc', () => {
    const t = setup(vi.fn().mockReturnValue(of(terminal)));
    t.store.trigger('n1', '000001');
    t.batches.next([event('translation.pipeline.changed'), event('translation.pipeline.changed')]);
    expect(t.getStatus).toHaveBeenCalledTimes(2);
    expect(t.store.finished()).toBe(0);
  });

  it('sự kiện finished: tăng finished một lần và ngừng theo dõi', () => {
    const t = setup();
    t.store.trigger('n1', '000001');
    t.getStatus.mockReturnValue(of(terminal));
    t.batches.next([event('translation.pipeline.finished')]);
    expect(t.store.finished()).toBe(1);
    expect(t.store.pipeline()).toEqual(terminal);
    expect(t.batches.observed).toBe(false);
  });

  it('nối lại (lô rỗng) hoặc làm mới tay mà pipeline đã xong thì tính là kết thúc', () => {
    const t = setup();
    t.store.trigger('n1', '000001');
    t.batches.next([]);
    expect(t.store.finished()).toBe(0);
    t.getStatus.mockReturnValue(of(terminal));
    t.store.refreshNow();
    expect(t.store.finished()).toBe(1);
    t.store.refreshNow();
    expect(t.store.finished()).toBe(1);
  });

  it('lỗi đọc trạng thái hiện ra và được xoá khi đọc lại thành công', () => {
    const t = setup(
      vi.fn().mockReturnValue(
        throwError(() => new HttpErrorResponse({ status: 500, error: { errorMessage: 'hỏng' } })),
      ),
    );
    t.store.trigger('n1', '000001');
    expect(t.store.error()).toBe('hỏng');
    t.getStatus.mockReturnValue(of(running));
    t.batches.next([event('translation.pipeline.changed')]);
    expect(t.store.error()).toBeNull();
  });

  it('lần đọc bù sau khi nối lại mà hỏng thì thử lại, không bỏ lỡ kết thúc', () => {
    const t = setup();
    t.store.trigger('n1', '000001');
    let failing = true;
    t.getStatus.mockReturnValue(
      defer(() => (failing ? throwError(() => new Error('down')) : of(terminal))),
    );
    t.batches.next([]);
    failing = false;
    vi.advanceTimersByTime(5000);
    expect(t.store.finished()).toBe(1);
  });
});
