import {
  ChangeDetectionStrategy,
  Component,
  DestroyRef,
  InjectionToken,
  ElementRef,
  afterNextRender,
  effect,
  inject,
  input,
  signal,
  viewChild,
} from '@angular/core';
import { ThemeService } from '@core/theme/theme.service';
import { readChartPalette } from '../../../utils/theme-colors';
import { LightweightLineChartAdapter } from './lightweight-line-chart.adapter';
import type { LineChartAdapter } from './lightweight-line-chart.adapter';
import type { ChartPalette } from '../../../utils/theme-colors';
import type { LineSeriesInput } from './line-chart.models';

export type LineChartAdapterFactory = (element: HTMLElement, palette: ChartPalette, compact: boolean) => LineChartAdapter;

export const LINE_CHART_ADAPTER_FACTORY = new InjectionToken<LineChartAdapterFactory>('LINE_CHART_ADAPTER_FACTORY', {
  providedIn: 'root',
  factory: () => (el, palette, compact) => new LightweightLineChartAdapter(el, palette, compact),
});

@Component({
  selector: 'app-line-chart',
  standalone: false,
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './line-chart.component.html',
  styleUrl: './line-chart.component.css',
})
export class LineChartComponent {
  private readonly theme = inject(ThemeService);
  private readonly createAdapter = inject(LINE_CHART_ADAPTER_FACTORY);
  private readonly destroyRef = inject(DestroyRef);
  private readonly host = viewChild.required<ElementRef<HTMLElement>>('host');

  readonly series = input<readonly LineSeriesInput[]>([]);
  readonly height = input(240);
  readonly ariaLabel = input('shared.lineChart.label');
  readonly compact = input(false);

  private readonly adapter = signal<LineChartAdapter | null>(null);

  constructor() {
    afterNextRender(() => {
      const adapter = this.createAdapter(this.host().nativeElement, readChartPalette(), this.compact());
      this.adapter.set(adapter);
      this.destroyRef.onDestroy(() => adapter.destroy());
    });
    effect(() => this.adapter()?.setSeries(this.series()));
    effect(() => this.adapter()?.setCompact(this.compact()));
    effect(() => {
      this.theme.mode();
      this.adapter()?.applyPalette(readChartPalette());
    });
  }
}
