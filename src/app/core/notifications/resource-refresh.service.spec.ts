import { TestBed } from '@angular/core/testing';
import { Subject } from 'rxjs';

import { NOTIFICATION_SOCKET } from '../integrations/notification-socket/notification-socket';
import { ResourceRefreshService } from './resource-refresh.service';
import type { ToolEvent, ToolEventMessage } from './tool-event.model';

const message = (kind: string, id: string, eventId = 'e'): ToolEventMessage => ({
  source: 's',
  event: { eventId, type: 't', resource: { kind, id } },
});

describe('ResourceRefreshService', () => {
  let events: Subject<ToolEventMessage>;
  let reconnected: Subject<void>;
  let service: ResourceRefreshService;

  beforeEach(() => {
    vi.useFakeTimers();
    events = new Subject();
    reconnected = new Subject();
    TestBed.configureTestingModule({
      providers: [
        { provide: NOTIFICATION_SOCKET, useValue: { events$: events, reconnected$: reconnected } },
      ],
    });
    service = TestBed.inject(ResourceRefreshService);
  });
  afterEach(() => vi.useRealTimers());

  const collect = (kind: string, id?: () => string | null) => {
    const batches: (readonly ToolEvent[])[] = [];
    const subscription = service.watch(kind, id).subscribe((batch) => batches.push(batch));
    return { batches, subscription };
  };

  it('lọc đúng kind và id', () => {
    let current: string | null = '1';
    const { batches } = collect('a', () => current);
    events.next(message('a', '1'));
    events.next(message('a', '2'));
    events.next(message('b', '1'));
    vi.advanceTimersByTime(500);
    expect(batches.map((batch) => batch.length)).toEqual([1]);
    current = null;
    events.next(message('a', '1'));
    vi.advanceTimersByTime(500);
    expect(batches).toHaveLength(1);
  });

  it('50 sự kiện trong 500 ms thành một lần phát', () => {
    const { batches } = collect('a');
    for (let i = 0; i < 50; i++) events.next(message('a', String(i)));
    vi.advanceTimersByTime(499);
    expect(batches).toHaveLength(0);
    vi.advanceTimersByTime(1);
    expect(batches.map((batch) => batch.length)).toEqual([50]);
  });

  it('dòng sự kiện liên tục 5 giây vẫn phát đều, khoảng 10 lần', () => {
    const { batches } = collect('a');
    for (let i = 0; i < 100; i++) {
      events.next(message('a', '1'));
      vi.advanceTimersByTime(50);
    }
    vi.advanceTimersByTime(500);
    expect(batches.length).toBeGreaterThanOrEqual(9);
    expect(batches.length).toBeLessThanOrEqual(11);
  });

  it('nối lại vẫn phát [] riêng dù cùng cửa sổ có sự kiện', () => {
    const { batches } = collect('a');
    events.next(message('a', '1'));
    reconnected.next();
    vi.advanceTimersByTime(500);
    expect(batches.map((batch) => batch.length).sort()).toEqual([0, 1]);
  });

  it('nối lại thì phát [], huỷ đăng ký thì không phát nữa', () => {
    const { batches, subscription } = collect('a');
    reconnected.next();
    vi.advanceTimersByTime(500);
    expect(batches).toEqual([[]]);
    events.next(message('a', '1'));
    subscription.unsubscribe();
    vi.advanceTimersByTime(500);
    expect(batches).toHaveLength(1);
  });
});
