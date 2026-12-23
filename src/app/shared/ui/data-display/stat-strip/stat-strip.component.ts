import { ChangeDetectionStrategy, Component, input } from '@angular/core';

export interface StatItem {
  /** key i18n */
  readonly label: string;
  readonly value: string | number | null;
  readonly tone?: 'default' | 'success' | 'warning' | 'danger';
}

/** Một dải số liệu gọn thay cho nhiều thẻ rời: 2 cột trên điện thoại, một hàng từ 768px. */
@Component({
  selector: 'app-stat-strip',
  standalone: false,
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <dl class="strip">
      @for (item of items(); track item.label) {
        <div class="stat">
          <dt class="stat__label">{{ item.label | translateContent }}</dt>
          <dd class="stat__value" [class]="'stat__value stat__value--' + (item.tone ?? 'default')">{{ item.value ?? '—' }}</dd>
        </div>
      }
    </dl>
  `,
  styles: `
    :host { display: block; min-width: 0; }
    .strip { display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: 1px; margin: 0; overflow: hidden; border: 1px solid var(--app-border); border-radius: 12px; background: var(--app-border); }
    @media (min-width: 768px) { .strip { grid-auto-flow: column; grid-auto-columns: minmax(0, 1fr); grid-template-columns: none; } }
    .stat { display: grid; gap: 2px; padding: 0.75rem 1rem; background: var(--app-surface); }
    .stat__label { color: var(--app-text-muted); font-size: 0.8125rem; }
    .stat__value { margin: 0; color: var(--app-text); font-size: 1.25rem; font-weight: 700; font-variant-numeric: tabular-nums; overflow-wrap: anywhere; }
    .stat__value--success { color: var(--app-ok-text); }
    .stat__value--warning { color: var(--app-warn-text); }
    .stat__value--danger { color: var(--app-bad-text); }
  `,
})
export class StatStripComponent {
  readonly items = input.required<readonly StatItem[]>();
}
