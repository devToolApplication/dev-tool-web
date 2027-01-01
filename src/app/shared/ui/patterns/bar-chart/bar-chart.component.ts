import {
  afterRenderEffect,
  ChangeDetectionStrategy,
  Component,
  computed,
  ElementRef,
  inject,
  input,
  viewChild,
} from '@angular/core';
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
  readonly locale = input<string | undefined>();
  readonly scrollToEnd = input(false);
  private readonly viewport = viewChild<ElementRef<HTMLElement>>('viewport');

  constructor() {
    afterRenderEffect(() => {
      this.bars();
      this.series();
      if (!this.scrollToEnd()) return;
      const viewport = this.viewport()?.nativeElement;
      if (viewport) viewport.scrollLeft = viewport.scrollWidth;
    });
  }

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
      ...this.series().map((item) => {
        const value = bar.values[item.key] ?? 0;
        const formatted = this.locale()
          ? new Intl.NumberFormat(this.locale()).format(value)
          : String(value);
        return `${this.i18n.t(item.labelKey)}: ${formatted}`;
      }),
    ].join(', ');
  }

  label(key: string): string {
    return this.i18n.t(key);
  }
}
