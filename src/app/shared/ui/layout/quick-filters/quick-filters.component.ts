import { ChangeDetectionStrategy, Component, input, output } from '@angular/core';

export interface QuickFilter {
  readonly id: string;
  /** key i18n */
  readonly label: string;
  readonly count?: number | null;
}

/** Hàng chip lọc nhanh, chọn một; trượt ngang trên điện thoại. */
@Component({
  selector: 'app-quick-filters',
  standalone: false,
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <div class="chips" role="group">
      @for (item of items(); track item.id) {
          <app-chip [label]="item.label" [count]="item.count ?? null" [interactive]="true" [selected]="value() === item.id" [disabled]="disabled()" (chipClick)="picked.emit(item.id)"></app-chip>
      }
    </div>
  `,
  styles: `
    :host { display: block; min-width: 0; }
    .chips { display: flex; gap: 0.5rem; overflow-x: auto; padding-block: 0.375rem; scrollbar-width: none; }
    @media (min-width: 768px) { .chips { flex-wrap: wrap; overflow-x: visible; } }
    app-chip { flex: none; }
  `,
})
export class QuickFiltersComponent {
  readonly items = input.required<readonly QuickFilter[]>();
  readonly value = input<string | null>(null);
  readonly disabled = input(false);
  readonly picked = output<string>();
}
