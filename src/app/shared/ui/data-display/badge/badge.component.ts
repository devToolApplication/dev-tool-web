import { ChangeDetectionStrategy, Component, Input } from '@angular/core';

export type BadgeVariant = 'default' | 'info' | 'success' | 'warning' | 'danger' | 'muted' | 'ai' | 'neutral';
export type BadgeSize = 'sm' | 'md';

@Component({
  selector: 'app-badge',
  standalone: false,
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './badge.component.html',
  styleUrl: './badge.component.css',
})
export class BadgeComponent {
  @Input() label = '';
  @Input() variant: BadgeVariant = 'default';
  @Input() size: BadgeSize = 'md';
  @Input() icon?: string;
  @Input() tooltip?: string;
  /** Show a pulsing status dot before the label (best used with variant='success') */
  @Input() pulse = false;
  /** Chấm tròn trước nhãn (trang trí). */
  @Input() dot = false;

  get resolvedVariant(): BadgeVariant {
    return ['default', 'info', 'success', 'warning', 'danger', 'muted', 'ai', 'neutral'].includes(this.variant)
      ? this.variant
      : 'default';
  }
}
