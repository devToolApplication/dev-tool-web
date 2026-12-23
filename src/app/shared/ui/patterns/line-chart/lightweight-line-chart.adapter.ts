import { LineSeries, LineStyle, createChart } from 'lightweight-charts';
import type { IChartApi, ISeriesApi, UTCTimestamp } from 'lightweight-charts';
import type { ChartPalette } from '../../../utils/theme-colors';
import type { LineSeriesInput, LineTone } from './line-chart.models';

export interface LineChartLib {
  readonly createChart: typeof createChart;
  readonly LineSeries: typeof LineSeries;
  readonly LineStyle: typeof LineStyle;
}

export const defaultLineChartLib: LineChartLib = { createChart, LineSeries, LineStyle };

export interface LineChartAdapter {
  setSeries(inputs: readonly LineSeriesInput[]): void;
  setCompact(compact: boolean): void;
  applyPalette(palette: ChartPalette): void;
  destroy(): void;
}

const MIN_BAR_SPACING_PX = 0.001;

function toneColor(p: ChartPalette, tone: LineTone): string {
  return tone === 'primary' ? p.primary : p[tone];
}

export class LightweightLineChartAdapter implements LineChartAdapter {
  private readonly chart: IChartApi;
  private series: { input: LineSeriesInput; api: ISeriesApi<'Line'> }[] = [];
  private palette: ChartPalette;

  constructor(
    element: HTMLElement,
    palette: ChartPalette,
    private compact: boolean,
    private readonly lib: LineChartLib = defaultLineChartLib,
  ) {
    this.palette = palette;
    const options = this.options(palette);
    // Mặc định 0.5px/điểm khiến fitContent cắt mất phần đầu của đường hàng chục nghìn điểm.
    // Chỉ đặt lúc tạo: gửi lại qua applyOptions thì thư viện huỷ fitContent đang chờ vẽ.
    this.chart = this.lib.createChart(element, { ...options, timeScale: { ...options.timeScale, minBarSpacing: MIN_BAR_SPACING_PX } });
  }

  setSeries(inputs: readonly LineSeriesInput[]): void {
    for (const s of this.series) {
      this.chart.removeSeries(s.api);
    }
    this.series = inputs.map((input) => {
      const api = this.chart.addSeries(this.lib.LineSeries, {
        color: toneColor(this.palette, input.tone),
        lineWidth: 2,
        lineStyle: input.dashed ? this.lib.LineStyle.Dashed : this.lib.LineStyle.Solid,
        priceLineVisible: false,
        lastValueVisible: !this.compact,
        title: this.compact ? '' : input.label,
      });
      api.setData(input.points.map((p) => ({ time: p.time as UTCTimestamp, value: p.value })));
      return { input, api };
    });
    this.chart.timeScale().fitContent();
  }

  setCompact(compact: boolean): void {
    this.compact = compact;
    this.chart.applyOptions(this.options(this.palette));
  }

  applyPalette(palette: ChartPalette): void {
    this.palette = palette;
    this.chart.applyOptions(this.options(palette));
    for (const s of this.series) {
      s.api.applyOptions({ color: toneColor(palette, s.input.tone) });
    }
  }

  destroy(): void {
    this.chart.remove();
  }

  private options(p: ChartPalette) {
    return {
      autoSize: true,
      layout: { background: { color: p.bg }, textColor: p.text },
      grid: {
        vertLines: { color: this.compact ? 'transparent' : p.grid },
        horzLines: { color: this.compact ? 'transparent' : p.grid },
      },
      leftPriceScale: { visible: false },
      rightPriceScale: { visible: !this.compact, borderColor: p.grid },
      timeScale: { visible: !this.compact, borderColor: p.grid },
      crosshair: { vertLine: { visible: !this.compact }, horzLine: { visible: !this.compact } },
      handleScroll: !this.compact,
      handleScale: !this.compact,
    };
  }
}
