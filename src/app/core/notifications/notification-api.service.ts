import { HttpClient, HttpContext } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { Observable, map } from 'rxjs';

import { environment } from '../../../enviroment/environment';
import { SKIP_UNAUTHORIZED_LOGOUT } from '../http/auth-context';
import type { BaseResponse, Page, PageDto } from '../http/base-response.model';
import { toPage } from '../http/base-response.model';
import { unwrapData } from '../http/error-message';
import { toHttpParams } from '../http/http-params';
import { toNotificationItem } from './notification.model';
import type { NotificationDto, NotificationItem } from './notification.model';

const base = () => `${environment.apiUrl.toolMcrsAdminUrl}/notifications`;
// Chuông gọi API ở mọi lần mở app: người không có quyền tool-mcrs không được vì thế mà bị đăng xuất.
const background = () => new HttpContext().set(SKIP_UNAUTHORIZED_LOGOUT, true);

@Injectable({ providedIn: 'root' })
export class NotificationApiService {
  private readonly http = inject(HttpClient);

  list(page: number, size: number): Observable<Page<NotificationItem>> {
    return this.http
      .get<BaseResponse<PageDto<NotificationDto>>>(base(), {
        params: toHttpParams({ page, size }),
        context: background(),
      })
      .pipe(map((response) => toPage(unwrapData(response), toNotificationItem)));
  }

  unreadCount(): Observable<number> {
    return this.http
      .get<BaseResponse<{ count: number }>>(`${base()}/unread-count`, { context: background() })
      .pipe(map((response) => unwrapData(response).count));
  }

  markRead(id: string): Observable<unknown> {
    return this.http.post(`${base()}/${encodeURIComponent(id)}/read`, {}, { context: background() });
  }

  markAllRead(): Observable<unknown> {
    return this.http.post(`${base()}/read-all`, {}, { context: background() });
  }
}
