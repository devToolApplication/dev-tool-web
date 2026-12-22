export type NotificationSeverity = 'info' | 'success' | 'error';

/** Sự kiện `tool-mcrs` đẩy xuống. Không chở dữ liệu nghiệp vụ: màn hình tự gọi lại API theo `resource`. */
export interface ToolEvent {
  readonly eventId: string;
  readonly type: string;
  readonly resource: { readonly kind: string; readonly id: string };
  readonly notify?: {
    readonly severity: NotificationSeverity;
    readonly titleKey: string;
    readonly params?: Readonly<Record<string, string>>;
    readonly link?: string;
  };
}

export interface ToolEventMessage {
  readonly source: string;
  readonly notificationId?: string;
  readonly event: ToolEvent;
}
