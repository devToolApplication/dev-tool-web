import { ChangeDetectionStrategy, Component, input, output } from '@angular/core';
import type { Params } from '@angular/router';

export type ChipVariant = 'default' | 'link' | 'success' | 'danger' | 'warning' | 'ai' | 'muted';

@Component({
  selector: 'app-chip',
  standalone: false,
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './chip.component.html',
  styleUrl: './chip.component.css',
})
export class ChipComponent {
  readonly label = input('');
  readonly variant = input<ChipVariant>('default');
  readonly count = input<number | null>(null);
  readonly dot = input(false);
  readonly routerLink = input<string | readonly unknown[] | null>(null);
  readonly queryParams = input<Params | null>(null);
  readonly interactive = input(false);
  readonly removable = input(false);
  readonly selected = input(false);
  readonly disabled = input(false);
  readonly disabledReason = input<string | null>(null);

  readonly chipClick = output<void>();
  readonly remove = output<void>();

  onActivate(event: Event): void {
    if (this.disabled()) {
      event.preventDefault();
      event.stopPropagation();
      return;
    }
    this.chipClick.emit();
  }

  onRemove(event: Event): void {
    event.stopPropagation();
    if (!this.disabled()) {
      this.remove.emit();
    }
  }
}
