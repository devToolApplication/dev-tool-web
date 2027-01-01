import { ChangeDetectionStrategy, Component, input } from '@angular/core';
import type { BarDatum, BarSeries } from './bar-chart.models';

@Component({
  selector: 'app-bar-chart',
  standalone: false,
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './bar-chart.component.html',
  styleUrl: './bar-chart.component.css',
})
export class BarChartComponent {
  readonly bars = input<readonly BarDatum[]>([]);
  readonly series = input<readonly BarSeries[]>([]);
  readonly ariaLabel = input('');
}
