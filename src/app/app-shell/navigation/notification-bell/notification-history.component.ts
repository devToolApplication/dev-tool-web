import { ChangeDetectionStrategy, Component, computed, inject, input, output } from '@angular/core';
import { I18nService } from '@core/i18n/i18n.service';
import { formatDate, formatTime } from '@shared/utils/date-time';
import { formatNotificationTitle } from '@core/notifications/notification.model';
import type { NotificationItem } from '@core/notifications/notification.model';

type HistorySeverity = NotificationItem['severity'];

export interface NotificationHistoryGroup {
  readonly label: string | null;
  readonly rows: readonly NotificationItem[];
}

const severityIcon: Record<HistorySeverity, string> = {
  success: 'pi pi-check',
  info: 'pi pi-info-circle',
  warning: 'pi pi-exclamation-triangle',
  error: 'pi pi-times',
};

@Component({
  selector: 'app-notification-history',
  standalone: false,
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './notification-history.component.html',
  styleUrl: './notification-history.component.css',
})
export class NotificationHistoryComponent {
  private readonly i18n = inject(I18nService);
  readonly rows = input<readonly NotificationItem[]>([]);
  readonly novelTitles = input<ReadonlyMap<string, string>>(new Map());
  readonly hasMore = input(false);
  readonly loading = input(false);
  readonly error = input<string | null>(null);
  readonly picked = output<NotificationItem>();
  readonly loadMore = output<void>();
  readonly retry = output<void>();
  readonly groups = computed(() => this.groupRows(this.rows()));

  icon(severity: HistorySeverity): string { return severityIcon[severity] ?? severityIcon.info; }
  severityLabel(severity: HistorySeverity): string { return `notification.severity.${severity}`; }
  time(value: Date | null): string { return formatTime(value); }
  title(row: NotificationItem): string {
    return formatNotificationTitle(this.i18n.t(row.titleKey), row.params);
  }

  titleFor(row: NotificationItem): string | null {
    const match = row.link?.match(/^\/novel-translate\/novels\/([^/?#]+)/);
    if (!match) return null;
    return this.novelTitles().get(decodeURIComponent(match[1])) ?? null;
  }

  private groupRows(rows: readonly NotificationItem[]): NotificationHistoryGroup[] {
    const groups: NotificationHistoryGroup[] = [];
    const keys = new Map<string, number>();
    const undated: NotificationItem[] = [];
    const today = new Date();
    const yesterday = new Date(today);
    yesterday.setDate(today.getDate() - 1);
    for (const row of rows) {
      const value = row.createdAt;
      if (!value) {
        undated.push(row);
        continue;
      }
      const date = new Date(value);
      const key = `${date.getFullYear()}-${date.getMonth()}-${date.getDate()}`;
      let label = formatDate(date);
      if (date.toDateString() === today.toDateString()) label = 'notification.day.today';
      else if (date.toDateString() === yesterday.toDateString()) label = 'notification.day.yesterday';
      const existing = keys.get(key);
      if (existing === undefined) {
        keys.set(key, groups.length);
        groups.push({ label, rows: [row] });
      } else {
        const group = groups[existing];
        groups[existing] = { ...group, rows: [...group.rows, row] };
      }
    }
    if (undated.length) groups.push({ label: null, rows: undated });
    return groups;
  }
}
