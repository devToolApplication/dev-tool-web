import { ChangeDetectionStrategy, Component, computed, input } from '@angular/core';
import { parseMarkdownLite } from '../../utils/markdown-lite';

/** Render markdown rút gọn bằng cây node (không `innerHTML`). */
@Component({
  selector: 'tb-md-text',
  standalone: false,
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    @for (b of blocks(); track $index) {
      @switch (b.type) {
        @case ('paragraph') {
          <p class="md__p"><ng-container *ngTemplateOutlet="inline; context: { $implicit: b.children }"></ng-container></p>
        }
        @case ('list') {
          <ul class="md__ul">
            @for (item of b.items; track $index) {
              <li><ng-container *ngTemplateOutlet="inline; context: { $implicit: item }"></ng-container></li>
            }
          </ul>
        }
        @case ('codeBlock') {
          <pre class="md__pre"><code>{{ b.value }}</code></pre>
        }
      }
    }
    <ng-template #inline let-nodes>
      @for (n of nodes; track $index) {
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
