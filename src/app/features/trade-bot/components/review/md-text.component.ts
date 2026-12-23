import { ChangeDetectionStrategy, Component, computed, input } from '@angular/core';
import { parseMarkdownLite } from '../../utils/markdown-lite';

/** Render markdown rút gọn bằng cây node (không `innerHTML`). */
@Component({
  selector: 'tb-md-text',
  standalone: false,
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    @for (b of blocks(); track b) {
      @switch (b.type) {
        @case ('paragraph') {
          <p class="md__p"><ng-container *ngTemplateOutlet="inline; context: { $implicit: b.children }"></ng-container></p>
        }
        @case ('list') {
          <ul class="md__ul">
            @for (item of b.items; track item) {
              <li><ng-container *ngTemplateOutlet="inline; context: { $implicit: item }"></ng-container></li>
            }
          </ul>
        }
        @case ('heading') {
          @if (b.level <= 2) {
            <h4 class="md__h"><ng-container *ngTemplateOutlet="inline; context: { $implicit: b.children }"></ng-container></h4>
          } @else {
            <h5 class="md__h md__h--sub"><ng-container *ngTemplateOutlet="inline; context: { $implicit: b.children }"></ng-container></h5>
          }
        }
        @case ('table') {
          <div class="md__scroll">
            <table class="md__table">
              <thead>
                <tr>
                  @for (c of b.header; track $index) {
                    <th scope="col"><ng-container *ngTemplateOutlet="inline; context: { $implicit: c }"></ng-container></th>
                  }
                </tr>
              </thead>
              <tbody>
                @for (row of b.rows; track $index) {
                  <tr>
                    @for (c of row; track $index) {
                      <td><ng-container *ngTemplateOutlet="inline; context: { $implicit: c }"></ng-container></td>
                    }
                  </tr>
                }
              </tbody>
            </table>
          </div>
        }
        @case ('codeBlock') {
          <pre class="md__pre"><code>{{ b.value }}</code></pre>
        }
      }
    }
    <ng-template #inline let-nodes>
      @for (n of nodes; track n) {
        @switch (n.type) {
          @case ('strong') {<strong>{{ n.value }}</strong>}
          @case ('em') {<em>{{ n.value }}</em>}
          @case ('code') {<code class="md__code">{{ n.value }}</code>}
          @case ('link') {<a class="md__a" [routerLink]="n.href">{{ n.value }}</a>}
          @default {<ng-container>{{ n.value }}</ng-container>}
        }
      }
    </ng-template>
  `,
  styles: `
    :host { display: block; overflow-wrap: anywhere; }
    .md__p { margin: 0 0 6px; }
    .md__p:last-child { margin-bottom: 0; }
    .md__h { margin: 8px 0 6px; font-size: 14px; font-weight: 600; }
    .md__h--sub { font-size: 13px; }
    .md__scroll { overflow-x: auto; margin: 0 0 6px; }
    .md__table { border-collapse: collapse; font-size: 13px; font-variant-numeric: tabular-nums; }
    .md__table th, .md__table td { padding: 4px 10px; border-bottom: 1px solid var(--app-border); text-align: left; white-space: nowrap; }
    .md__ul { margin: 0 0 6px; padding-left: 18px; }
    .md__code { font-family: var(--app-font-mono); font-size: 0.9em; padding: 1px 4px; border-radius: 4px; background: var(--app-surface-subtle, var(--app-bg)); }
    .md__pre { margin: 0 0 6px; padding: 8px; overflow-x: auto; border-radius: 6px; background: var(--app-surface-subtle, var(--app-bg)); font-family: var(--app-font-mono); font-size: 12px; }
    .md__a { color: var(--app-link); text-decoration: underline; }
  `,
})
export class MdTextComponent {
  readonly source = input<string | null>('');
  protected readonly blocks = computed(() => parseMarkdownLite(this.source() ?? ''));
}
