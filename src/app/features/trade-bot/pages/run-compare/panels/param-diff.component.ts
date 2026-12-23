import { ChangeDetectionStrategy, Component, computed, input, signal } from '@angular/core';
import type { TableConfig } from '@shared/ui/patterns/table/table-config.model';
import type { ParamDiffRow } from '../run-compare.vm';

/** Bảng tham số hai bên; dòng khác nhau tô cảnh báo, kèm nút xem JSON đối chiếu. */
@Component({
  selector: 'tb-compare-param-diff',
  standalone: false,
  changeDetection: ChangeDetectionStrategy.OnPush,
  styles: `
    :host { display: block; min-width: 0; }
    .card { padding: 16px; border: 1px solid var(--app-border); border-radius: 12px; background: var(--app-surface); display: grid; gap: 12px; }
    .top { display: flex; flex-wrap: wrap; align-items: center; justify-content: space-between; gap: 8px; }
    h3 { margin: 0; font-size: 1rem; }
    .sub { margin: 0; font-size: 0.8125rem; color: var(--app-text-muted); }
  `,
  template: `
    <section class="card" [attr.aria-label]="'tradeBot.compare.params' | translateContent">
      <div class="top">
        <div>
          <h3>{{ 'tradeBot.compare.params' | translateContent }}</h3>
          <p class="sub">{{ changed() }} {{ 'tradeBot.compare.paramsChanged' | translateContent }}</p>
        </div>
        <span data-action="all"><app-button variant="ghost" size="sm" [label]="showAll() ? 'tradeBot.compare.onlyChanged' : 'tradeBot.compare.allParams'" (buttonClick)="showAll.set(!showAll())"></app-button></span>
        <span data-action="json"><app-button variant="secondary" size="sm" label="tradeBot.compare.viewJson" [disabled]="!specA() && !specB()" (buttonClick)="json.set(true)"></app-button></span>
      </div>
      @if (rows().length === 0) {
        <p class="sub">{{ 'tradeBot.compare.paramsEmpty' | translateContent }}</p>
      } @else {
        <app-table [config]="config" [rows]="tableRows()"></app-table>
      }
    </section>
    <app-dialog [visible]="json()" header="tradeBot.compare.viewJson" width="min(960px, 96vw)" (visibleChange)="json.set($event)">
      <app-diff-viewer [before]="specA()" [after]="specB()"></app-diff-viewer>
    </app-dialog>
  `,
})
export class CompareParamDiffComponent {
  readonly rows = input.required<readonly ParamDiffRow[]>();
  readonly specA = input<unknown>(null);
  readonly specB = input<unknown>(null);
  protected readonly json = signal(false);
  protected readonly showAll = signal(false);
  protected readonly tableRows = computed(() => this.rows().filter((r) => this.showAll() || r.changed));
  protected readonly config: TableConfig<ParamDiffRow> = {
    rowKey: (r) => r.path,
    rowClass: (r) => (r.changed ? 'is-warning' : null),
    columns: [
      { key: 'path', header: 'tradeBot.compare.param', type: 'text', mono: true, value: (r) => r.path, mobilePriority: 1 },
      { key: 'a', header: 'A', type: 'text', mono: true, value: (r) => r.a ?? '—', mobilePriority: 2 },
      { key: 'b', header: 'B', type: 'text', mono: true, value: (r) => r.b ?? '—', mobilePriority: 3 },
    ],
  };
  protected changed(): number {
    return this.rows().filter((r) => r.changed).length;
  }
}
