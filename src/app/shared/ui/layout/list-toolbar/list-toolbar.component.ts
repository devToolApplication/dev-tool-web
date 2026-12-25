import { ChangeDetectionStrategy, Component, input, output, signal } from '@angular/core';
import type { FilterPanelField } from '../filter-panel/filter-panel.component';
import type { QuickFilter } from '../quick-filters/quick-filters.component';

@Component({
  selector: 'app-list-toolbar',
  standalone: false,
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    @if (filters().length > 0 || quickFilters().length > 0) {
      <div class="list-toolbar">
        @if (quickFilters().length > 0) {
          <div class="list-toolbar__quick">
            <app-quick-filters [items]="quickFilters()" [value]="quickValue()" [disabled]="disabled()" (picked)="quickPicked.emit($event)"></app-quick-filters>
            @if (filters().length > 0) {
              <span data-action="toggle-filters">
                <app-button variant="secondary" size="sm" icon="pi pi-filter" label="filter" [disabled]="disabled()" (buttonClick)="filtersOpen.set(!filtersOpen())"></app-button>
              </span>
            }
          </div>
        }
        @if (filters().length > 0 && (quickFilters().length === 0 || filtersOpen())) {
          <app-filter-panel
            layout="inline"
            mode="auto"
            [filters]="filters()"
            [values]="filterValues()"
            [initialValues]="initialFilterValues()"
            (valueChange)="filterChange.emit($event)"
            (reset)="filterReset.emit()"
          ></app-filter-panel>
        }
      </div>
    }
  `,
  styles: `
    :host { display: block; min-width: 0; }
    .list-toolbar { display: grid; gap: 0.5rem; min-width: 0; }
    .list-toolbar__quick { display: flex; align-items: center; justify-content: space-between; gap: 0.5rem; min-width: 0; }
    .list-toolbar__quick app-quick-filters { flex: 1; }
  `,
})
export class ListToolbarComponent {
  readonly quickFilters = input<readonly QuickFilter[]>([]);
  readonly quickValue = input<string | null>(null);
  readonly filters = input<FilterPanelField[]>([]);
  readonly filterValues = input<Record<string, unknown>>({});
  readonly initialFilterValues = input<Record<string, unknown>>({});
  readonly disabled = input(false);

  readonly quickPicked = output<string>();
  readonly filterChange = output<Record<string, unknown>>();
  readonly filterReset = output<void>();

  protected readonly filtersOpen = signal(false);
}
