import { ChangeDetectionStrategy, Component, input, signal } from '@angular/core';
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
    .wrap { overflow-x: auto; }
    table { width: 100%; border-collapse: collapse; font-size: 0.8125rem; }
    th, td { text-align: left; padding: 6px 8px; border-bottom: 1px solid var(--app-border); font-family: var(--app-font-mono); overflow-wrap: anywhere; }
    th { font-family: inherit; color: var(--app-text-muted); font-weight: 600; }
    tr.is-warning td { background: var(--app-warn-bg); }
    .none { color: var(--app-text-muted); }
  `,
  template: `
    <section class="card" [attr.aria-label]="'tradeBot.compare.params' | translateContent">
      <div class="top">
        <div>
          <h3>{{ 'tradeBot.compare.params' | translateContent }}</h3>
          <p class="sub">{{ changed() }} {{ 'tradeBot.compare.paramsChanged' | translateContent }}</p>
        </div>
        <app-button variant="secondary" size="sm" label="tradeBot.compare.viewJson" [disabled]="!specA() && !specB()" (buttonClick)="json.set(true)"></app-button>
      </div>
      @if (rows().length === 0) {
        <p class="sub">{{ 'tradeBot.compare.paramsEmpty' | translateContent }}</p>
      } @else {
        <div class="wrap">
          <table>
            <thead>
              <tr><th scope="col">{{ 'tradeBot.compare.param' | translateContent }}</th><th scope="col">A</th><th scope="col">B</th></tr>
            </thead>
            <tbody>
              @for (r of rows(); track r.path) {
                <tr [class.is-warning]="r.changed">
                  <td>{{ r.path }}</td>
                  <td [class.none]="r.a === null">{{ r.a ?? '—' }}</td>
                  <td [class.none]="r.b === null">{{ r.b ?? '—' }}</td>
                </tr>
              }
            </tbody>
          </table>
        </div>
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
  protected changed(): number {
    return this.rows().filter((r) => r.changed).length;
  }
}
