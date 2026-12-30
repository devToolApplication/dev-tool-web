import type { NotificationSeverity } from './tool-event.model';

export interface NotificationItem {
  readonly id: string;
  readonly source: string;
  readonly type: string;
  readonly resource: { readonly kind: string; readonly id: string };
  readonly severity: NotificationSeverity | 'warning';
  readonly titleKey: string;
  readonly params: Readonly<Record<string, string>>;
  readonly link: string | null;
  readonly createdAt: Date | null;
  readonly read: boolean;
}

/** Đúng như JSON của tool-mcrs; core bỏ field `null`. */
export interface NotificationDto extends Omit<NotificationItem, 'params' | 'link' | 'createdAt'> {
  readonly params?: Readonly<Record<string, string>>;
  readonly link?: string | null;
  readonly createdAt?: string | null;
}

export function toNotificationItem(dto: NotificationDto): NotificationItem {
  const createdAt = dto.createdAt ? new Date(dto.createdAt) : null;
  return {
    ...dto,
    params: dto.params ?? {},
    link: dto.link ?? null,
    createdAt: createdAt && !Number.isNaN(createdAt.getTime()) ? createdAt : null,
  };
}

/** Thay `{tên}` trong câu đã dịch bằng tham số; tham số thiếu thì giữ nguyên để lộ lỗi. */
export function formatNotificationTitle(
  template: string,
  params: Readonly<Record<string, string>>,
): string {
  return template.replace(/\{(\w+)\}/g, (match, name: string) => params[name] ?? match);
}
