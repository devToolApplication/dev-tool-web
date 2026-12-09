import { ChangeDetectionStrategy, Component, computed, input } from '@angular/core';
import { REVIEW_CHANGE_META } from '../../models/status';
import type { ReviewChange } from '../../models/status';

@Component({
  selector: 'tb-review-change-tag',
  standalone: false,
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `<app-badge size="sm" [label]="meta().labelKey" [variant]="meta().variant"></app-badge>`,
})
export class ReviewChangeTagComponent {
  readonly change = input<ReviewChange>('UNCHANGED');
  protected readonly meta = computed(() => REVIEW_CHANGE_META[this.change()]);
}
