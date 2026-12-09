import { ChangeDetectionStrategy, Component, Input } from '@angular/core';
import type { BadgeVariant } from '../badge/badge.component';
import type { UiRouterLink } from '../../types/router-link.model';

@Component({
  selector: 'app-summary-metric-card',
  standalone: false,
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './summary-metric-card.component.html',
  styleUrl: './summary-metric-card.component.css',
})
export class SummaryMetricCardComponent {
  @Input({ required: true }) label = '';
  @Input() value: string | number | null = null;
  @Input() prefix = '';
  @Input() suffix = '';
  @Input() emptyValue = 'notAvailable';
  @Input() loading = false;
  @Input() error?: string | null;
  @Input() trend?: string | number | null;
  @Input() trendVariant: BadgeVariant = 'default';
  @Input() routerLink?: UiRouterLink;
  @Input() queryParams?: Record<string, unknown>;
  @Input() hint?: string;
  @Input() tone: 'default' | 'success' | 'danger' | 'warning' = 'default';
  @Input() density: 'default' | 'compact' = 'default';

  get displayValue(): string | number {
    return this.value ?? this.emptyValue;
  }

  get trendLabel(): string {
    return this.trend == null ? '' : String(this.trend);
  }
}
