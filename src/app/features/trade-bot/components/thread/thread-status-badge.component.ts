import { ChangeDetectionStrategy, Component, computed, input } from '@angular/core';
import { THREAD_STATUS_META } from '../../models/status';
import type { ThreadStatus } from '../../models/status';

@Component({
  selector: 'tb-thread-status-badge',
  standalone: false,
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `<app-badge size="sm" [label]="meta().labelKey" [variant]="meta().variant"></app-badge>`,
})
export class ThreadStatusBadgeComponent {
  readonly status = input.required<ThreadStatus>();
  protected readonly meta = computed(() => THREAD_STATUS_META[this.status()]);
}
