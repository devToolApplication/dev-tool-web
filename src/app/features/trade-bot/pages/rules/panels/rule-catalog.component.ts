import { ChangeDetectionStrategy, Component, input, output } from '@angular/core';
import type { CatalogEntry } from '../../../models/rule/rule.model';

/** Catalog evaluator: khái niệm, tham số với khoảng hợp lệ, facts sinh ra. */
@Component({
  selector: 'tb-rule-catalog',
  standalone: false,
  changeDetection: ChangeDetectionStrategy.OnPush,
  styles: `
    :host { display: block; min-width: 0; }
    .grid { display: grid; gap: 12px; grid-template-columns: minmax(0, 1fr); }
    @media (min-width: 900px) { .grid { grid-template-columns: repeat(2, minmax(0, 1fr)); } }
    .card { padding: 14px; border: 1px solid var(--app-border); border-radius: 12px; background: var(--app-surface); display: grid; gap: 8px; min-width: 0; }
    h4 { margin: 0; font-family: ui-monospace, monospace; font-size: 0.9375rem; }
    p { margin: 0; font-size: 0.8125rem; color: var(--app-text-muted); }
    .h { font-size: 0.75rem; font-weight: 600; color: var(--app-text-muted); text-transform: uppercase; letter-spacing: 0.02em; }
    ul { margin: 0; padding: 0; list-style: none; display: grid; gap: 2px; font-size: 0.8125rem; }
    li { font-family: ui-monospace, monospace; }
    .tags { display: flex; flex-wrap: wrap; gap: 4px; }
  `,
  template: `
    @if (error()) {
      <app-error-state [message]="error()!" retryLabel="retry" (retry)="retry.emit()"></app-error-state>
    } @else if (loading()) {
      <app-skeleton-card></app-skeleton-card>
    } @else {
      <div class="grid">
        @for (e of entries(); track e.evaluator) {
          <section class="card">
            <h4>{{ e.evaluator }}</h4>
            <app-chip [label]="e.concept" variant="muted"></app-chip>
            <p>{{ e.description }}</p>
            @if (e.params.length) {
              <span class="h">{{ 'tradeBot.rules.catalog.params' | translateContent }}</span>
              <ul>
                @for (p of e.params; track p.name) {
                  <li>{{ p.name }}: {{ p.min ?? '−∞' }} … {{ p.max ?? '+∞' }}@if (p.default !== null) { ({{ 'tradeBot.rules.catalog.default' | translateContent }} {{ p.default }}) }</li>
                }
              </ul>
            }
            @if (e.facts.length) {
              <span class="h">{{ 'tradeBot.rules.catalog.facts' | translateContent }}</span>
              <span class="tags">
                @for (f of e.facts; track f) {
                  <app-chip [label]="f" variant="default"></app-chip>
                }
              </span>
            }
          </section>
        }
      </div>
    }
  `,
})
export class RuleCatalogComponent {
  readonly entries = input.required<readonly CatalogEntry[]>();
  readonly loading = input(false);
  readonly error = input<string | null>(null);
  readonly retry = output<void>();
}
