import { ChangeDetectionStrategy, Component, computed, input } from '@angular/core';

export type ProgressTone = 'default' | 'success' | 'warning' | 'danger' | 'ai';
export type ProgressSize = 'xs' | 'sm';

@Component({
  selector: 'app-progress-meter',
  standalone: false,
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './progress-meter.component.html',
  styleUrl: './progress-meter.component.css',
})
export class ProgressMeterComponent {
  readonly value = input(0);
  readonly max = input(100);
  readonly label = input<string>('');
  readonly tone = input<ProgressTone>('default');
  readonly size = input<ProgressSize>('sm');
  readonly showValue = input(false);
  readonly indeterminate = input(false);

  readonly percent = computed(() => {
    const max = this.max();
    if (max <= 0) {
      return 0;
    }
    return Math.min(100, Math.max(0, Math.round((this.value() / max) * 100)));
  });

  readonly valueText = computed(() => `${this.value()} / ${this.max()}`);
}
