import { ChangeDetectionStrategy, Component, computed, inject, input } from '@angular/core';
import { I18nService } from '@core/i18n/i18n.service';
import { interpolate } from '../../../utils/interpolate';
import type { OpsIssue } from '../../../models/ops/ops.model';
import { issueCounts } from '../operations.vm';

/** Băng tổng: "Cần xử lý N việc · x lỗi, y cảnh báo"; bấm để mở danh sách `issues`. */
@Component({
  selector: 'tb-ops-summary',
  standalone: false,
  changeDetection: ChangeDetectionStrategy.OnPush,
  styles: `
    :host { display: block; min-width: 0; }
    .box { border: 1px solid var(--app-border); border-radius: 12px; background: var(--app-surface); padding: 14px 16px; display: grid; gap: 8px; }
    .box--error { border-color: var(--app-bad-border); background: var(--app-bad-bg); }
    .box--warning { border-color: var(--app-warn-text); }
    h2 { margin: 0; font-size: 1.0625rem; }
    .box--error h2 { color: var(--app-bad-text); }
    ul { margin: 0; padding: 0; list-style: none; display: grid; gap: 4px; }
    li { display: flex; gap: 8px; font-size: 0.9375rem; overflow-wrap: anywhere; }
  `,
  template: `
    <div class="box" [class.box--error]="counts().errors > 0" [class.box--warning]="counts().errors === 0 && counts().warnings > 0">
      <h2>{{ title() }}</h2>
      @if (counts().total > 0) {
        <ul>
          @for (i of issues(); track i) {
            <li>
              <span aria-hidden="true">{{ i.severity === 'error' ? '✕' : '!' }}</span>
              <span class="sr-only">{{ 'tradeBot.operations.severity.' + i.severity | translateContent }}:</span>
              <span>{{ i.message }}</span>
            </li>
          }
        </ul>
      }
    </div>
  `,
})
export class OpsSummaryComponent {
  private readonly i18n = inject(I18nService);
  readonly issues = input.required<readonly OpsIssue[]>();
  protected readonly counts = computed(() => issueCounts(this.issues()));
  protected readonly title = computed(() => {
    this.i18n.language();
    const n = this.counts().total;
    return n === 0 ? this.i18n.t('tradeBot.operations.allGood') : interpolate(this.i18n.t('tradeBot.operations.needActionCount'), { n });
  });
}
