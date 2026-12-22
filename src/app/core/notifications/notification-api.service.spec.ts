import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';

import { environment } from '../../../enviroment/environment';
import { NotificationApiService } from './notification-api.service';

const base = `${environment.apiUrl.toolMcrsAdminUrl}/notifications`;

describe('NotificationApiService', () => {
  let api: NotificationApiService;
  let http: HttpTestingController;

  beforeEach(() => {
    TestBed.configureTestingModule({
      providers: [provideHttpClient(), provideHttpClientTesting()],
    });
    api = TestBed.inject(NotificationApiService);
    http = TestBed.inject(HttpTestingController);
  });
  afterEach(() => http.verify());

  it('tải trang: URL, params, bóc envelope', () => {
    let result: unknown;
    api.list(1, 20).subscribe((page) => (result = page));
    const request = http.expectOne(`${base}?page=1&size=20`);
    expect(request.request.method).toBe('GET');
    request.flush({
      status: 200,
      data: {
        data: [{ id: 'n1', source: 's', type: 't', resource: { kind: 'k', id: '1' }, severity: 'info', titleKey: 'notification.x', read: false }],
        metadata: { totalElements: 21, currentPage: 1, size: 20 },
      },
    });
    expect(result).toMatchObject({ totalElements: 21, items: [{ id: 'n1', params: {}, link: null }] });
  });

  it('số chưa đọc', () => {
    let count = -1;
    api.unreadCount().subscribe((value) => (count = value));
    http.expectOne(`${base}/unread-count`).flush({ status: 200, data: { count: 3 } });
    expect(count).toBe(3);
  });

  it('đánh dấu đã đọc một và tất cả (envelope không có data)', () => {
    const done: string[] = [];
    api.markRead('a/b').subscribe(() => done.push('one'));
    api.markAllRead().subscribe(() => done.push('all'));
    const one = http.expectOne(`${base}/a%2Fb/read`);
    expect(one.request.method).toBe('POST');
    one.flush({ status: 200 });
    http.expectOne(`${base}/read-all`).flush({ status: 200 });
    expect(done).toEqual(['one', 'all']);
  });
});
