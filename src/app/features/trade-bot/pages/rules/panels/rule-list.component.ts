import { ChangeDetectionStrategy, Component, input, output } from '@angular/core';
import type { Rule } from '../../../models/rule/rule.model';

/** Danh sách rule dạng listbox: ↑/↓ di chuyển, Enter mở. */
@Component({
  selector: 'tb-rule-list',
  standalone: false,
  changeDetection: ChangeDetectionStrategy.OnPush,
  styles: `
    :host { display: block; min-width: 0; }
    .list { display: grid; gap: 6px; padding: 0; margin: 0; list-style: none; outline: none; }
    .list:focus-visible { outline: 2px solid var(--app-link); outline-offset: 2px; border-radius: 10px; }
    .item { padding: 10px 12px; border: 1px solid var(--app-border); border-radius: 10px; background: var(--app-surface); display: grid; gap: 6px; cursor: pointer; min-width: 0; }
    .item--active { border-color: var(--app-link); }
    .item--selected { background: var(--app-ai-bg, var(--app-surface)); border-color: var(--app-link); }
    .top { display: flex; justify-content: space-between; gap: 8px; align-items: baseline; min-width: 0; }
    .code { font-family: ui-monospace, monospace; font-weight: 600; font-size: 0.875rem; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
    .meta { font-size: 0.75rem; color: var(--app-text-muted); }
    .tags { display: flex; flex-wrap: wrap; gap: 4px; }
    .empty { margin: 0; font-size: 0.8125rem; color: var(--app-text-muted); }
  `,
  template: `
    @if (error()) {
      <app-error-state [message]="error()!" retryLabel="retry" (retry)="retry.emit()"></app-error-state>
    } @else if (loading() && rules().length === 0) {
      <app-skeleton-card></app-skeleton-card>
    } @else if (rules().length === 0) {
      <p class="empty">{{ 'tradeBot.rules.empty' | translateContent }}</p>
    } @else {
      <ul
        class="list"
        role="listbox"
        tabindex="0"
        [attr.aria-label]="'tradeBot.rules.listAria' | translateContent"
        [attr.aria-activedescendant]="'tb-rule-' + rules()[activeIndex()]?.code"
        (keydown)="onKey($event)"
      >
        @for (r of rules(); track r.code; let i = $index) {
          <li
            class="item"
            role="option"
            [id]="'tb-rule-' + r.code"
            [class.item--active]="i === activeIndex()"
            [class.item--selected]="r.code === selectedCode()"
            [attr.aria-selected]="r.code === selectedCode()"
            (click)="pick.emit(r.code)"
          >
            <span class="top">
              <span class="code">{{ r.code }}</span>
              <app-chip [label]="'tradeBot.rules.status.' + r.status | translateContent" [variant]="r.status === 'ACTIVE' ? 'success' : r.status === 'DRAFT' ? 'warning' : 'muted'"></app-chip>
            </span>
            <span class="meta">{{ r.name }} · {{ r.evaluator }} · v{{ r.version }} · {{ r.setupCount }} {{ 'tradeBot.rules.setupsUsing' | translateContent }}</span>
            @if (r.concepts.length) {
              <span class="tags">
                @for (c of r.concepts; track c) {
                  <app-chip [label]="c" variant="muted"></app-chip>
                }
              </span>
            }
          </li>
        }
      </ul>
    }
  `,
})
export class RuleListComponent {
  readonly rules = input.required<readonly Rule[]>();
  readonly activeIndex = input(0);
  readonly selectedCode = input<string | null>(null);
  readonly loading = input(false);
  readonly error = input<string | null>(null);
  readonly pick = output<string>();
  readonly step = output<number>();
  readonly retry = output<void>();

  protected onKey(e: KeyboardEvent): void {
    if (e.key === 'ArrowDown') {
      e.preventDefault();
      this.step.emit(1);
    } else if (e.key === 'ArrowUp') {
      e.preventDefault();
      this.step.emit(-1);
    } else if (e.key === 'Enter') {
      e.preventDefault();
      const r = this.rules()[this.activeIndex()];
      if (r) this.pick.emit(r.code);
    }
  }
}
