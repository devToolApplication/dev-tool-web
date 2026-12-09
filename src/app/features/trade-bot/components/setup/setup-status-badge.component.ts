import { ChangeDetectionStrategy, Component, computed, input } from '@angular/core';
import { SETUP_STATUS_META } from '../../models/status';
import type { SetupStatus } from '../../models/status';

@Component({
  selector: 'tb-setup-status-badge',
  standalone: false,
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `<app-badge size="sm" [label]="meta().labelKey" [variant]="meta().variant"></app-badge>`,
})
export class SetupStatusBadgeComponent {
  readonly status = input.required<SetupStatus>();
  protected readonly meta = computed(() => SETUP_STATUS_META[this.status()]);
}
