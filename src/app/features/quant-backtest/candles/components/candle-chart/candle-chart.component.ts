import {
  AfterViewInit,
  ChangeDetectionStrategy,
  Component,
  ElementRef,
  ViewChild,
  effect,
  inject,
  input,
  output,
  signal,
} from '@angular/core';
import { I18nService } from '../../../../../core/i18n/i18n.service';
import type { TableConfig } from '@shared/ui/patterns/table';
import * as echarts from 'echarts';
import type { CandleItemDto, CandleTimeframe } from '../../models/candle-data.model';
import { TIMEFRAMES } from '../../models/candle-data.model';

// ponytail: candlestick chart with accessible fallback table; add multi-indicator overlay (MA, RSI) when trade analysis panel is introduced
@Component({
  selector: 'app-candle-chart',
  standalone: false,
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './candle-chart.component.html',
  styleUrl: './candle-chart.component.css',
})
export class CandleChartComponent implements AfterViewInit {
  private readonly i18n = inject(I18nService);

  @ViewChild('chartContainer') chartContainer?: ElementRef<HTMLDivElement>;

  readonly candles = input<CandleItemDto[]>([]);
  readonly instrumentId = input<string>('');
  readonly selectedTimeframe = input<CandleTimeframe>('1m');
  readonly loading = input<boolean>(false);
  readonly error = input<string | null>(null);
  readonly errorCode = input<string | null>(null);
  readonly rangeStart = input<string>('');
  readonly rangeEnd = input<string>('');

  readonly timeframeChange = output<CandleTimeframe>();
  readonly retry = output<void>();
  readonly rangeApply = output<{ start: string; end: string }>();

  readonly timeframes = TIMEFRAMES;
  readonly showTable = signal(false);
  readonly rangeStartDraft = signal('');
  readonly rangeEndDraft = signal('');

  readonly tableConfig: TableConfig<CandleItemDto> = {
    title: 'quantBacktest.candles.chart.tableTitle',
    emptyTitle: 'quantBacktest.candles.chart.emptyTitle',
    emptyDescription: 'quantBacktest.candles.chart.emptyDesc',
    density: 'compact',
    pagination: true,
    rowKey: (row) => `${row.instrumentId}:${row.timestamp}`,
    columns: [
      {
        field: 'timestamp',
        header: 'quantBacktest.candles.col.timestamp',
        type: 'datetime',
        minWidth: '170px',
      },
      {
        field: 'open',
        header: 'quantBacktest.candles.col.open',
        type: 'text',
        align: 'right',
      },
      {
        field: 'high',
        header: 'quantBacktest.candles.col.high',
        type: 'text',
        align: 'right',
      },
      {
        field: 'low',
        header: 'quantBacktest.candles.col.low',
        type: 'text',
        align: 'right',
      },
      {
        field: 'close',
        header: 'quantBacktest.candles.col.close',
        type: 'text',
        align: 'right',
      },
      {
        field: 'volume',
        header: 'quantBacktest.candles.col.volume',
        type: 'text',
        align: 'right',
      },
    ],
  };

  private chartInstance: echarts.ECharts | null = null;
  private resizeObserver: ResizeObserver | null = null;

  constructor() {
    effect(() => {
      this.rangeStartDraft.set(this.rangeStart());
    });
    effect(() => {
      this.rangeEndDraft.set(this.rangeEnd());
    });
    effect(() => {
      this.candles();
      this.loading();
      this.selectedTimeframe();
      if (this.chartInstance) {
        this.updateChart();
      }
    });
  }

  ngAfterViewInit(): void {
    this.initChart();
  }

  ngOnDestroy(): void {
    this.resizeObserver?.disconnect();
    this.chartInstance?.dispose();
    this.chartInstance = null;
  }

  onSelectTimeframe(tf: CandleTimeframe): void {
    if (tf !== this.selectedTimeframe()) {
      this.timeframeChange.emit(tf);
    }
  }

  toggleTable(): void {
    this.showTable.update((v) => !v);
  }

  onRangeStartChange(value: string): void {
    this.rangeStartDraft.set(value);
  }

  onRangeEndChange(value: string): void {
    this.rangeEndDraft.set(value);
  }

  applyRange(): void {
    this.rangeApply.emit({
      start: this.rangeStartDraft(),
      end: this.rangeEndDraft(),
    });
  }

  resetRange(): void {
    this.rangeStartDraft.set('');
    this.rangeEndDraft.set('');
    this.rangeApply.emit({
      start: '',
      end: '',
    });
  }

  private initChart(): void {
    const container = this.chartContainer?.nativeElement;
    if (!container) return;

    this.chartInstance = echarts.init(container);
    this.updateChart();

    if (typeof ResizeObserver !== 'undefined') {
      this.resizeObserver = new ResizeObserver(() => this.chartInstance?.resize());
      this.resizeObserver.observe(container);
    }
  }

  private updateChart(): void {
    const chart = this.chartInstance;
    const container = this.chartContainer?.nativeElement;
    if (!chart || !container) return;

    const data = this.candles();
    if (!data.length) {
      chart.clear();
      return;
    }

    const styles = getComputedStyle(container);
    const token = (name: string) => styles.getPropertyValue(name).trim();

    const upColor = token('--app-chart-candle-up');
    const downColor = token('--app-chart-candle-down');
    const axisColor = token('--app-chart-axis');
    const gridColor = token('--app-chart-grid');

    const dates: string[] = [];
    const candleValues: [number, number, number, number][] = [];
    const volumes: [number, number, number][] = [];

    data.forEach((c, index) => {
      const open = parseFloat(c.open);
      const close = parseFloat(c.close);
      const low = parseFloat(c.low);
      const high = parseFloat(c.high);
      const vol = parseFloat(c.volume);

      dates.push(
        new Date(c.timestamp).toLocaleDateString(undefined, {
          timeZone: 'UTC',
          month: 'numeric',
          day: 'numeric',
          hour: '2-digit',
          minute: '2-digit',
        }),
      );
      candleValues.push([open, close, low, high]);
      volumes.push([index, vol, close >= open ? 1 : -1]);
    });

    const option: echarts.EChartsOption = {
      animation: false,
      tooltip: {
        trigger: 'axis',
        axisPointer: { type: 'cross' },
      },
      grid: [
        {
          left: '3%',
          right: '3%',
          top: '8%',
          height: '62%',
          containLabel: true,
        },
        {
          left: '3%',
          right: '3%',
          top: '75%',
          height: '18%',
          containLabel: true,
        },
      ],
      xAxis: [
        {
          type: 'category',
          data: dates,
          boundaryGap: false,
          axisLine: { lineStyle: { color: axisColor } },
          splitLine: { show: false },
          min: 'dataMin',
          max: 'dataMax',
        },
        {
          type: 'category',
          gridIndex: 1,
          data: dates,
          boundaryGap: false,
          axisLine: { lineStyle: { color: axisColor } },
          axisLabel: { show: false },
          splitLine: { show: false },
          min: 'dataMin',
          max: 'dataMax',
        },
      ],
      yAxis: [
        {
          scale: true,
          splitArea: { show: false },
          axisLine: { lineStyle: { color: axisColor } },
          splitLine: { lineStyle: { color: gridColor } },
        },
        {
          scale: true,
          gridIndex: 1,
          splitNumber: 2,
          axisLabel: { show: false },
          axisLine: { show: false },
          axisTick: { show: false },
          splitLine: { show: false },
        },
      ],
      series: [
        {
          name: this.instrumentId() || this.i18n.t('quantBacktest.candles.chart.series.candles'),
          type: 'candlestick',
          data: candleValues,
          itemStyle: {
            color: upColor,
            color0: downColor,
            borderColor: upColor,
            borderColor0: downColor,
          },
        },
        {
          name: this.i18n.t('quantBacktest.candles.chart.series.volume'),
          type: 'bar',
          xAxisIndex: 1,
          yAxisIndex: 1,
          data: volumes.map((v) => ({
            value: v[1],
            itemStyle: {
              color: v[2] > 0 ? upColor : downColor,
            },
          })),
        },
      ],
    };

    chart.setOption(option);
  }
}
