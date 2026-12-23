import { ChangeDetectionStrategy, Component, computed, inject, input } from '@angular/core';
import { I18nService } from '@core/i18n/i18n.service';
import { formatR } from '@shared/utils/number-format';
import type { LiveSummaryRow } from '../../../models/signal/signal.model';
import { interpolate } from '../../../utils/interpolate';
import { liveTone } from '../signals.vm';

const pct = (v: number | null): string => (v === null ? '—' : `${v.toFixed(1)}%`);
const r = (v: number | null): string => (v === null ? '—' : formatR(v));

/** Cảnh báo đầu trang cho setup chạy thật kém hơn kết quả ngoài mẫu. */
@Component({
  selector: 'tb-live-warnings',
  standalone: false,
  changeDetection: ChangeDetectionStrategy.OnPush,
  styles: `:host { display: grid; gap: 8px; min-width: 0; } :host:empty { display: none; }`,
  template: `
    @for (w of warnings(); track w.title) {
      <app-alert variant="danger" [title]="w.title" [message]="w.message"></app-alert>
    }
  `,
})
export class LiveWarningsComponent {
  private readonly i18n = inject(I18nService);
  readonly data = input.required<readonly LiveSummaryRow[]>();

  protected readonly warnings = computed(() => {
    this.i18n.language();
    return this.data()
      .filter((d) => liveTone(d) === 'danger')
      .map((d) => ({
        title: interpolate(this.i18n.t('tradeBot.signals.warnTitle'), { setup: `${d.setupCode}@v${d.version}` }),
        message: interpolate(this.i18n.t('tradeBot.signals.warnMessage'), { win: pct(d.liveWinRatePct), oosWin: pct(d.oosWinRatePct), avgR: r(d.liveAvgR), oosAvgR: r(d.oosAvgR) }),
      }));
  });
}
