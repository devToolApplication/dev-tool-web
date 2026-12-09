import { ChangeDetectionStrategy, Component, computed, input } from '@angular/core';

interface Node {
  readonly key: string;
  readonly value: string | null;
  readonly depth: number;
}

function flatten(v: unknown, key: string, depth: number, out: Node[]): void {
  if (Array.isArray(v)) {
    out.push({ key, value: `[${v.length}]`, depth });
    v.forEach((x, i) => flatten(x, String(i), depth + 1, out));
  } else if (v && typeof v === 'object') {
    out.push({ key, value: null, depth });
    for (const [k, x] of Object.entries(v)) flatten(x, k, depth + 1, out);
  } else {
    out.push({ key, value: JSON.stringify(v), depth });
  }
}

/** Cây cấu hình (chỉ đọc) của rule/setup để người không quen JSON vẫn đọc được. Thuần hiển thị. */
@Component({
  selector: 'tb-rule-tree-view',
  standalone: false,
  changeDetection: ChangeDetectionStrategy.OnPush,
  styles: `
    :host { display: block; }
    ul { list-style: none; margin: 0; padding: 0; font-family: var(--app-font-mono); font-size: 0.8125rem; }
    li { padding: 2px 0; }
    .k { color: var(--app-text-muted); }
    .v { color: var(--app-text); }
    .empty { color: var(--app-text-muted); font-size: 0.8125rem; }
  `,
  template: `
    @if (nodes().length) {
      <ul role="tree" [attr.aria-label]="'tradeBot.rules.tree' | translateContent">
        @for (n of nodes(); track $index) {
          <li role="treeitem" [attr.aria-level]="n.depth + 1" [style.padding-left.px]="n.depth * 16">
            <span class="k">{{ n.key }}</span>@if (n.value !== null) {<span class="k">: </span><span class="v">{{ n.value }}</span>}
          </li>
        }
      </ul>
    } @else {
      <p class="empty">{{ 'tradeBot.rules.treeEmpty' | translateContent }}</p>
    }
  `,
})
export class RuleTreeViewComponent {
  readonly value = input<unknown>(null);
  protected readonly nodes = computed(() => {
    const v = this.value();
    if (v === null || v === undefined) return [];
    const out: Node[] = [];
    flatten(v, 'root', 0, out);
    return out;
  });
}
