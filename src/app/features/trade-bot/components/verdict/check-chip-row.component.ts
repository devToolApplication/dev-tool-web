import { ChangeDetectionStrategy, Component, computed, inject, input } from '@angular/core';
import { I18nService } from '@core/i18n/i18n.service';
import type { RunCheck } from '../../models/run/run.model';
import { toCheckVm } from '../../models/run/check';

@Component({
  selector: 'tb-check-chip-row',
  standalone: false,
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <ul class="row" [attr.aria-label]="'tradeBot.check.title' | translateContent">
      @for (c of shown(); track c.key) {
        <li>
          <app-chip [label]="text(c)" [variant]="c.pass ? 'success' : 'danger'"></app-chip>
        </li>
      }
      @if (hiddenCount() > 0) {
        <li><app-chip [label]="'+' + hiddenCount()" variant="muted"></app-chip></li>
      }
    </ul>
  `,
  styles: `
    .row { display: flex; flex-wrap: wrap; gap: 6px; list-style: none; margin: 0; padding: 0; }
  `,
})
export class CheckChipRowComponent {
  private readonly i18n = inject(I18nService);
  readonly checks = input.required<readonly RunCheck[]>();
  /** Mobile: chỉ hiện chip trượt, còn lại gộp "+n". */
  readonly compact = input(false);

  protected readonly vms = computed(() => this.checks().map(toCheckVm));
  protected readonly shown = computed(() => {
    const all = this.vms();
    return this.compact() ? all.filter((c) => !c.pass) : all;
  });
  protected readonly hiddenCount = computed(() => this.vms().length - this.shown().length);

  protected text(c: { pass: boolean; labelKey: string; valueText: string }): string {
    return `${c.pass ? '✓' : '✕'} ${this.i18n.t(c.labelKey)} ${c.valueText}`;
  }
}
