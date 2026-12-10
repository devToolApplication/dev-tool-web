import { ChangeDetectionStrategy, Component, input, output } from '@angular/core';
import type { Branch } from '../../models/rule/rule.model';

/** Cây nhánh của rule: thụt lề theo `depth`, công tắc lớp phủ và số lần khớp. Thuần hiển thị. */
@Component({
  selector: 'tb-rule-branch-list',
  standalone: false,
  changeDetection: ChangeDetectionStrategy.OnPush,
  styles: `
    :host { display: block; }
    ul { list-style: none; margin: 0; padding: 0; display: grid; gap: 4px; }
    li { display: flex; flex-wrap: wrap; align-items: center; gap: 4px 12px; padding: 8px 10px; border: 1px solid var(--app-border); border-radius: 8px; background: var(--app-surface); }
    li.strong { border-color: var(--app-warn-text); }
    .desc { flex: 1 1 160px; min-width: 0; display: grid; gap: 2px; }
    .alias { font-family: var(--app-font-mono); font-size: 0.8125rem; font-weight: 600; }
    .meta { font-size: 0.75rem; color: var(--app-text-muted); }
    .count { font-family: var(--app-font-mono); font-size: 0.8125rem; white-space: nowrap; }
    .hint { margin: 8px 0 0; font-size: 0.8125rem; color: var(--app-warn-text); }
  `,
  template: `
    <ul role="tree" [attr.aria-label]="'tradeBot.preview.branches' | translateContent">
      @for (b of branches(); track b.alias) {
        <li role="treeitem" [attr.aria-level]="b.depth + 1" [style.margin-left.px]="b.depth * 16" [class.strong]="b.alias === strongest()">
          <span class="desc">
            <span class="alias">{{ b.alias }}</span>
            <span class="meta">{{ b.description }} · {{ b.tf }} · {{ b.evaluator }}</span>
          </span>
          <span class="count">{{ count(b) }}</span>
          <app-toggle-switch [label]="('tradeBot.rules.branch.show' | translateContent) + ' ' + b.alias" [value]="visible().has(b.alias)" (valueChange)="toggle.emit(b.alias)"></app-toggle-switch>
        </li>
      }
    </ul>
    @if (strongest()) {
      <p class="hint">{{ 'tradeBot.preview.strongestHint' | translateContent }}: <b class="alias">{{ strongest() }}</b></p>
    }
  `,
})
export class RuleBranchListComponent {
  readonly branches = input.required<readonly Branch[]>();
  readonly visible = input.required<ReadonlySet<string>>();
  readonly strongest = input<string | null>(null);
  readonly toggle = output<string>();

  protected count(b: Branch): string {
    return b.kind === 'condition' && b.truePct != null ? `${b.truePct}%` : String(b.matches);
  }
}
