import { ChangeDetectionStrategy, Component, inject, input } from '@angular/core';
import { I18nService } from '@core/i18n/i18n.service';
import type { TokenUsageTotals } from '../../../../models/token-usage.model';
import { formatCompactTokens, formatTokenCount } from '../../../../models/token-usage.format';

@Component({
  selector: 'ai-token-summary',
  standalone: false,
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './token-summary.component.html',
  styleUrl: './token-summary.component.css',
})
export class TokenSummaryComponent {
  private readonly i18n = inject(I18nService);
  readonly totals = input.required<TokenUsageTotals>();
  readonly today = input<number | null>(null);

  readonly uncached = () => this.totals().newInput + this.totals().output;
  readonly share = (value: number) =>
    this.totals().total === 0 ? 0 : (value / this.totals().total) * 100;

  formatNumber(value: number, maximumFractionDigits = 0): string {
    return new Intl.NumberFormat(this.i18n.language(), { maximumFractionDigits }).format(value);
  }

  formatTokens(value: number): string {
    return formatCompactTokens(value, this.i18n.language());
  }

  formatTasks(value: number): string {
    return formatTokenCount(value, this.i18n.language());
  }

  text(key: string): string {
    return this.i18n.t(key);
  }
}
