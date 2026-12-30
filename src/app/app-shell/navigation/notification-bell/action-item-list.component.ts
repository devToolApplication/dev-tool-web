import { ChangeDetectionStrategy, Component, EventEmitter, Input, Output } from '@angular/core';
import type { ActionItem } from '@core/notifications/action-items/action-item.model';
import { I18nService } from '@core/i18n/i18n.service';
import { inject } from '@angular/core';

@Component({
  selector: 'app-action-item-list',
  standalone: false,
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './action-item-list.component.html',
  styleUrl: './action-item-list.component.css',
})
export class ActionItemListComponent {
  private readonly i18n = inject(I18nService);
  @Input() items: readonly ActionItem[] = [];
  @Input() loading = false;
  @Input() error: string | null = null;
  @Output() picked = new EventEmitter<ActionItem>();
  @Output() retry = new EventEmitter<void>();

  reviewLabel(count: number): string {
    return this.i18n.t('notification.todo.review').replace('{count}', String(count));
  }

  doneLabel(done: number, total: number): string {
    return this.i18n.t('notification.todo.done').replace('{done}', String(done)).replace('{total}', String(total));
  }
}
