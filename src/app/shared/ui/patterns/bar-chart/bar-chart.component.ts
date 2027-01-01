import { ChangeDetectionStrategy, Component, computed, inject, input } from '@angular/core';
import { I18nService } from '@core/i18n/i18n.service';
import type { BarDatum, BarSeries } from './bar-chart.models';

@Component({
  selector: 'app-bar-chart',
  standalone: false,
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './bar-chart.component.html',
  styleUrl: './bar-chart.component.css',
})
export class BarChartComponent {
  private readonly i18n = inject(I18nService);
  readonly bars = input<readonly BarDatum[]>([]);
  readonly series = input<readonly BarSeries[]>([]);
  readonly ariaLabel = input('');

  readonly maxValue = computed(() =>
    Math.max(
      0,
      ...this.bars().map((bar) =>
        this.series().reduce((sum, item) => sum + Math.max(0, bar.values[item.key] ?? 0), 0),
      ),
    ),
  );

  height(bar: BarDatum): string {
    if (this.maxValue() === 0) return '0%';
    const total = this.series().reduce(
      (sum, item) => sum + Math.max(0, bar.values[item.key] ?? 0),
      0,
    );
    return `${(total / this.maxValue()) * 100}%`;
  }

  segmentHeight(bar: BarDatum, key: string): string {
    const total = this.series().reduce(
      (sum, item) => sum + Math.max(0, bar.values[item.key] ?? 0),
      0,
    );
    if (total === 0) return '0%';
    return `${(Math.max(0, bar.values[key] ?? 0) / total) * 100}%`;
  }

  ariaText(bar: BarDatum): string {
    return [
      bar.label,
      bar.valueText,
      ...this.series().map((item) => `${this.i18n.t(item.labelKey)}: ${bar.values[item.key] ?? 0}`),
    ].join(', ');
  }

  label(key: string): string {
    return this.i18n.t(key);
  }
}
