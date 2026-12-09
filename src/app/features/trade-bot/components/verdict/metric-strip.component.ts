import { ChangeDetectionStrategy, Component, inject, input } from '@angular/core';
import { I18nService } from '@core/i18n/i18n.service';
import { formatNumber, formatPercent, formatR } from '@shared/utils/number-format';
import type { MetricVm } from '../../models/run/metric.vm';
import { interpolate } from '../../utils/interpolate';

@Component({
  selector: 'tb-metric-strip',
  standalone: false,
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <div class="strip" [class.strip--compact]="density() === 'compact'">
      @for (m of metrics(); track m.key) {
        <app-summary-metric-card
          [label]="m.labelKey"
          [value]="display(m)"
          [tone]="m.tone"
          [hint]="hint(m)"
          [density]="density()"
          emptyValue="—"
        ></app-summary-metric-card>
      }
    </div>
  `,
  styles: `
    .strip { display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: 12px; }
    @media (min-width: 768px) { .strip { grid-template-columns: repeat(3, minmax(0, 1fr)); } }
    @media (min-width: 1280px) { .strip { grid-template-columns: repeat(6, minmax(0, 1fr)); } }
  `,
})
export class MetricStripComponent {
  private readonly i18n = inject(I18nService);
  readonly metrics = input.required<readonly MetricVm[]>();
  readonly density = input<'default' | 'compact'>('default');

  protected display(m: MetricVm): string | null {
    if (m.value === null) return null;
    return m.format === 'percent' ? formatPercent(m.value) : m.format === 'r' ? formatR(m.value) : formatNumber(m.value, Number.isInteger(m.value) ? 0 : 2);
  }

  protected hint(m: MetricVm): string | undefined {
    return m.hintKey ? interpolate(this.i18n.t(m.hintKey), m.hintParams) : undefined;
  }
}
