import { ChangeDetectionStrategy, Component, computed, input, signal } from '@angular/core';
import type { OpsIssue } from '../../../models/ops/ops.model';
import { clockText, issueCounts } from '../operations.vm';

/** Băng tổng: "Cần xử lý N việc · x lỗi, y cảnh báo"; bấm để mở danh sách `issues`. */
@Component({
  selector: 'tb-ops-summary',
  standalone: false,
  changeDetection: ChangeDetectionStrategy.OnPush,
  styles: `
    :host { display: block; min-width: 0; }
    .box { border: 1px solid var(--app-border); border-radius: 12px; background: var(--app-surface); padding: 12px 16px; display: grid; gap: 10px; }
    .box--error { border-color: var(--app-bad); }
    .box--warning { border-color: var(--app-warn-text); }
    .row { display: flex; gap: 12px; align-items: center; justify-content: space-between; flex-wrap: wrap; }
    .title { font-weight: 600; }
    .meta { font-size: 0.75rem; color: var(--app-text-muted); font-variant-numeric: tabular-nums; }
    ul { margin: 0; padding: 0; list-style: none; display: grid; gap: 6px; }
    li { display: flex; gap: 8px; align-items: flex-start; font-size: 0.875rem; overflow-wrap: anywhere; }
  `,
  template: `
    <div class="box" [class.box--error]="counts().errors > 0" [class.box--warning]="counts().errors === 0 && counts().warnings > 0">
      <div class="row">
        <span class="title">
          @if (counts().total === 0) {
            {{ 'tradeBot.operations.allGood' | translateContent }}
          } @else {
            {{ 'tradeBot.operations.needAction' | translateContent }} {{ counts().total }} · {{ counts().errors }} {{ 'tradeBot.operations.errors' | translateContent }}, {{ counts().warnings }} {{ 'tradeBot.operations.warnings' | translateContent }}
          }
        </span>
        <span class="meta">{{ 'tradeBot.operations.autoRefresh' | translateContent }} · {{ time() }}</span>
      </div>
      @if (counts().total > 0) {
        <app-button variant="ghost" size="sm" [icon]="open() ? 'pi pi-chevron-up' : 'pi pi-chevron-down'" [label]="open() ? 'tradeBot.operations.hideIssues' : 'tradeBot.operations.showIssues'" (buttonClick)="open.set(!open())"></app-button>
        @if (open()) {
          <ul>
            @for (i of issues(); track $index) {
              <li><app-chip [label]="'tradeBot.operations.severity.' + i.severity | translateContent" [variant]="i.severity === 'error' ? 'danger' : 'warning'"></app-chip><span>{{ i.message }}</span></li>
            }
          </ul>
        }
      }
    </div>
  `,
})
export class OpsSummaryComponent {
  readonly issues = input.required<readonly OpsIssue[]>();
  readonly updatedAt = input<number | null>(null);
  protected readonly open = signal(false);
  protected readonly counts = computed(() => issueCounts(this.issues()));
  protected readonly time = computed(() => clockText(this.updatedAt()));
}
