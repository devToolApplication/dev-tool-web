import { ChangeDetectionStrategy, Component, inject, input } from '@angular/core';
import { I18nService } from '@core/i18n/i18n.service';
import type { TokenUsageModel } from '../../../../models/token-usage.model';
import { formatCompactTokens, formatTokenCount } from '../../../../models/token-usage.format';

@Component({
  selector: 'ai-model-usage',
  standalone: false,
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './model-usage.component.html',
  styleUrl: './model-usage.component.css',
})
export class ModelUsageComponent {
  private readonly i18n = inject(I18nService);
  readonly models = input<readonly TokenUsageModel[]>([]);

  readonly maximum = () =>
    Math.max(0, ...this.models().map((model) => model.newInput + model.cachedInput + model.output));

  total(model: TokenUsageModel): number {
    return model.newInput + model.cachedInput + model.output;
  }

  width(model: TokenUsageModel): number {
    return this.maximum() === 0 ? 0 : (this.total(model) / this.maximum()) * 100;
  }

  formatNumber(value: number): string {
    return formatCompactTokens(value, this.i18n.language());
  }

  formatTasks(value: number): string {
    return formatTokenCount(value, this.i18n.language());
  }

  text(key: string): string {
    return this.i18n.t(key);
  }
}
