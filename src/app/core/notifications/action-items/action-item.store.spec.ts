import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { provideRouter, Router } from '@angular/router';
import { TestBed } from '@angular/core/testing';
import { Subject } from 'rxjs';
import { describe, expect, it } from 'vitest';

import { PermissionService } from '../../auth/permission.service';
import { SKIP_UNAUTHORIZED_LOGOUT } from '../../http/auth-context';
import { NOTIFICATION_SOCKET } from '../../integrations/notification-socket/notification-socket';
import { ActionItemStore } from './action-item.store';

const base = 'http://localhost:31040/novel-translate-service/v1/novels';
const novel = (id: string, review: number, done = 0, total = review + done) => ({
  id,
  title: `Novel ${id}`,
  chapterCount: total,
  statusCounts: { NEEDS_REVIEW: review, QA_PASSED: done },
});

function setup(canRead = true) {
  const events$ = new Subject<never>();
  const reconnected$ = new Subject<void>();
  TestBed.configureTestingModule({
    providers: [
      provideHttpClient(),
      provideHttpClientTesting(),
      provideRouter([{ path: 'novel-translate/novels/:novelId', children: [] }, { path: 'settings', children: [] }]),
      { provide: PermissionService, useValue: { has: () => canRead } },
      { provide: NOTIFICATION_SOCKET, useValue: { events$, reconnected$ } },
    ],
  });
  const http = TestBed.inject(HttpTestingController);
  const store = TestBed.inject(ActionItemStore);
  return { http, store };
}

describe('ActionItemStore', () => {
  it('filters novels with no chapters to review and sorts highest first', () => {
    const { http, store } = setup();
    store.start();
    http.expectOne(base).flush({ data: [novel('n1', 1), novel('n2', 0), novel('n3', 7, 25, 1622)] });

    expect(store.items().map((item) => item.review)).toEqual([7, 1]);
    expect(store.novelTitles().size).toBe(3);
    expect(store.items()[0]).toMatchObject({ done: 25, total: 1622 });
    http.verify();
  });

  it('does not request novels without read permission', () => {
    const { http, store } = setup(false);
    store.start();
    expect(store.available()).toBe(false);
    http.expectNone(base);
  });

  it('keeps existing items when a reload fails', () => {
    const { http, store } = setup();
    store.start();
    http.expectOne(base).flush({ data: [novel('n1', 4)] });
    const previous = store.items();
    store.reload();
    http.expectOne(base).flush('failed', { status: 500, statusText: 'Server Error' });

    expect(store.items()).toEqual(previous);
    expect(store.error()).not.toBeNull();
    http.verify();
  });

  it('reloads after navigating away from a novel page', async () => {
    const { http, store } = setup();
    store.start();
    http.expectOne(base).flush({ data: [] });
    const router = TestBed.inject(Router);
    await router.navigateByUrl('/novel-translate/novels/n1');
    await router.navigateByUrl('/settings');
    http.expectOne(base).flush({ data: [] });
    http.verify();
  });

  it('marks its request to skip unauthorized logout', () => {
    const { http, store } = setup();
    store.start();
    const request = http.expectOne(base);
    expect(request.request.context.get(SKIP_UNAUTHORIZED_LOGOUT)).toBe(true);
    request.flush({ data: [] });
    http.verify();
  });

  it('does not restart a slow request, and reloads once after it finishes', () => {
    const { http, store } = setup();
    store.start();
    const first = http.expectOne(base);
    store.reload();
    store.reload();
    expect(first.cancelled).toBe(false);
    http.expectNone(base);

    first.flush({ data: [novel('n1', 1)] });
    http.expectOne(base).flush({ data: [novel('n1', 2)] });
    expect(store.items()[0].review).toBe(2);
    http.verify();
  });
});
