import { ChangeDetectionStrategy, Component, input, output } from '@angular/core';
import type { CatalogEntry, CatalogParam } from '../../../models/rule/rule.model';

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
    li { font-family: ui-monospace, monospace; overflow-wrap: anywhere; }
    .meta { color: var(--app-text-muted); }
    .tags { display: flex; flex-wrap: wrap; gap: 4px; }
    .fact { padding: 2px 8px; border: 1px solid var(--app-border); border-radius: 999px; font-family: ui-monospace, monospace; font-size: 0.75rem; background: var(--app-surface); }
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
            @if (e.description) {
              <p>{{ e.description }}</p>
            }
            @if (e.params.length) {
              <span class="h">{{ 'tradeBot.rules.catalog.params' | translateContent }}</span>
              <ul>
                @for (p of e.params; track p.name) {
                  <li>{{ p.name }}: {{ rangeText(p) }}@if (p.kind === 'number' && p.step !== null) { <span class="meta"> · {{ 'tradeBot.rules.catalog.step' | translateContent }} {{ p.step }}</span> }@if (p.default !== null) { <span class="meta"> ({{ 'tradeBot.rules.catalog.default' | translateContent }} {{ isFullList(p) ? ('tradeBot.rules.catalog.all' | translateContent) : defaultText(p) }})</span> }</li>
                }
              </ul>
            }
            @if (e.facts.length) {
              <span class="h">{{ 'tradeBot.rules.catalog.facts' | translateContent }}</span>
              <span class="tags">
                @for (f of e.facts; track f) {
                  <!-- Tên fact là định danh thô: không đi qua app-chip vì chip dịch nhãn (open/close sẽ thành "Mở"/"Đóng"). -->
                  <span class="fact">{{ f }}</span>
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

  /** Số: min … max; chọn một: các giá trị cho phép; chọn nhiều: giá trị cho phép hoặc khoảng số. */
  protected rangeText(p: CatalogParam): string {
    if (p.values.length) return p.values.join(' | ');
    return `${p.min ?? '−∞'} … ${p.max ?? '+∞'}`;
  }

  protected defaultText(p: CatalogParam): string {
    return Array.isArray(p.default) ? p.default.join(', ') : String(p.default);
  }

  /** Mặc định dạng danh sách chọn đủ mọi giá trị thì ghi "tất cả" thay vì liệt kê 24 số. */
  protected isFullList(p: CatalogParam): boolean {
    if (p.kind !== 'list' || !Array.isArray(p.default)) return false;
    const total = p.values.length || (p.min !== null && p.max !== null ? p.max - p.min + 1 : -1);
    return p.default.length === total;
  }
}
