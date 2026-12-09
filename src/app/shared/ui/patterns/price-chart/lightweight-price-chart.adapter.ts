import {
  CandlestickSeries,
  HistogramSeries,
  LineSeries,
  LineStyle,
  createChart,
  createSeriesMarkers,
} from 'lightweight-charts';
import type {
  IChartApi,
  IPriceLine,
  IPrimitivePaneRenderer,
  IPrimitivePaneView,
  ISeriesApi,
  ISeriesMarkersPluginApi,
  ISeriesPrimitive,
  SeriesAttachedParameter,
  SeriesMarker,
  Time,
  UTCTimestamp,
} from 'lightweight-charts';
import { withAlpha } from '../../../utils/theme-colors';
import type { ChartPalette } from '../../../utils/theme-colors';
import type {
  ChartMarker,
  CrosshairInfo,
  LineOverlay,
  PriceBand,
  PriceBar,
  PriceLine,
  SubPane,
  VerticalMarker,
  VisibleRange,
} from './price-chart.models';

export interface ChartLib {
  readonly createChart: typeof createChart;
  readonly createSeriesMarkers: typeof createSeriesMarkers;
  readonly CandlestickSeries: typeof CandlestickSeries;
  readonly LineSeries: typeof LineSeries;
  readonly HistogramSeries: typeof HistogramSeries;
  readonly LineStyle: typeof LineStyle;
}

export const defaultChartLib: ChartLib = {
  createChart,
  createSeriesMarkers,
  CandlestickSeries,
  LineSeries,
  HistogramSeries,
  LineStyle,
};

export interface PriceChartAdapter {
  setBars(bars: readonly PriceBar[]): void;
  setMarkers(markers: readonly ChartMarker[]): void;
  setLines(lines: readonly PriceLine[]): void;
  setBands(bands: readonly PriceBand[]): void;
  setVerticals(verticals: readonly VerticalMarker[]): void;
  setOverlays(overlays: readonly LineOverlay[]): void;
  setSubPanes(panes: readonly SubPane[]): void;
  setUtc(utc: boolean): void;
  setHeight(height: number): void;
  applyPalette(palette: ChartPalette): void;
  destroy(): void;
}

export interface PriceChartCallbacks {
  onMarkerClick(id: string): void;
  onVisibleRange(range: VisibleRange): void;
  onCrosshair(info: CrosshairInfo): void;
}

type Tone = 'up' | 'down' | 'ok' | 'bad' | 'ai' | 'muted' | 'ma' | 'zone';

function toneColor(palette: ChartPalette, tone: Tone): string {
  return palette[tone === 'ok' ? 'ok' : tone === 'bad' ? 'bad' : tone];
}

const ts = (time: number): UTCTimestamp => time as UTCTimestamp;

/** Vẽ dải vùng (from–to, bottom–top) và đường dọc bằng primitive của chart. */
class OverlayPrimitive implements ISeriesPrimitive<Time> {
  private attachedParams: SeriesAttachedParameter<Time> | null = null;
  bands: PriceBand[] = [];
  verticals: VerticalMarker[] = [];
  palette: ChartPalette;

  constructor(palette: ChartPalette) {
    this.palette = palette;
  }

  attached(param: SeriesAttachedParameter<Time>): void {
    this.attachedParams = param;
  }

  detached(): void {
    this.attachedParams = null;
  }

  requestUpdate(): void {
    this.attachedParams?.requestUpdate();
  }

  paneViews(): readonly IPrimitivePaneView[] {
    const params = this.attachedParams;
    const renderer: IPrimitivePaneRenderer = {
      draw: (target) => {
        if (!params) {
          return;
        }
        target.useBitmapCoordinateSpace(({ context, horizontalPixelRatio: hr, verticalPixelRatio: vr, bitmapSize }) => {
          const timeScale = params.chart.timeScale();
          for (const band of this.bands) {
            const x1 = timeScale.timeToCoordinate(ts(band.from));
            const x2 = timeScale.timeToCoordinate(ts(band.to));
            const y1 = params.series.priceToCoordinate(band.top);
            const y2 = params.series.priceToCoordinate(band.bottom);
            if (x1 === null || x2 === null || y1 === null || y2 === null) {
              continue;
            }
            const color = toneColor(this.palette, band.tone);
            context.fillStyle = withAlpha(color, 0.16);
            context.fillRect(Math.min(x1, x2) * hr, Math.min(y1, y2) * vr, Math.abs(x2 - x1) * hr, Math.abs(y2 - y1) * vr);
            if (band.label) {
              context.fillStyle = color;
              context.font = `${11 * vr}px sans-serif`;
              context.fillText(band.label, Math.min(x1, x2) * hr + 4 * hr, Math.min(y1, y2) * vr + 12 * vr);
            }
          }
          for (const v of this.verticals) {
            const x = timeScale.timeToCoordinate(ts(v.time));
            if (x === null) {
              continue;
            }
            const color = v.tone === 'active' ? this.palette.primary : this.palette.muted;
            context.strokeStyle = color;
            context.setLineDash([4 * hr, 4 * hr]);
            context.lineWidth = hr;
            context.beginPath();
            context.moveTo(x * hr, 0);
            context.lineTo(x * hr, bitmapSize.height);
            context.stroke();
            context.setLineDash([]);
            context.fillStyle = color;
            context.font = `${11 * vr}px sans-serif`;
            context.fillText(v.label, x * hr + 4 * hr, 12 * vr);
          }
        });
      },
    };
    return [{ renderer: () => renderer, zOrder: () => 'bottom' }];
  }
}

export class LightweightPriceChartAdapter implements PriceChartAdapter {
  private readonly chart: IChartApi;
  private readonly candles: ISeriesApi<'Candlestick'>;
  private readonly markersApi: ISeriesMarkersPluginApi<Time>;
  private readonly overlay: OverlayPrimitive;
  private readonly priceLines = new Map<string, IPriceLine>();
  private overlaySeries: ISeriesApi<'Line'>[] = [];
  private subSeries: ISeriesApi<'Line' | 'Histogram'>[] = [];
  private palette: ChartPalette;
  private utc = true;
  private readonly clickHandler: Parameters<IChartApi['subscribeClick']>[0];
  private readonly crosshairHandler: Parameters<IChartApi['subscribeCrosshairMove']>[0];
  private readonly rangeHandler: Parameters<ReturnType<IChartApi['timeScale']>['subscribeVisibleTimeRangeChange']>[0];

  constructor(
    private readonly element: HTMLElement,
    palette: ChartPalette,
    private readonly callbacks: PriceChartCallbacks,
    private readonly lib: ChartLib = defaultChartLib,
  ) {
    this.palette = palette;
    this.chart = this.lib.createChart(element, this.chartOptions(palette));
    this.candles = this.chart.addSeries(this.lib.CandlestickSeries, this.candleOptions(palette));
    this.markersApi = this.lib.createSeriesMarkers(this.candles, []);
    this.overlay = new OverlayPrimitive(palette);
    this.candles.attachPrimitive(this.overlay);

    this.clickHandler = (param) => {
      const id = param.hoveredObjectId;
      if (typeof id === 'string') {
        this.callbacks.onMarkerClick(id);
      }
    };
    this.crosshairHandler = (param) => {
      const price = param.seriesData.get(this.candles);
      this.callbacks.onCrosshair({
        time: typeof param.time === 'number' ? param.time : null,
        price: price && 'close' in price ? price.close : null,
      });
    };
    this.rangeHandler = (range) => {
      if (range) {
        this.callbacks.onVisibleRange({ from: Number(range.from), to: Number(range.to) });
      }
    };
    this.chart.subscribeClick(this.clickHandler);
    this.chart.subscribeCrosshairMove(this.crosshairHandler);
    this.chart.timeScale().subscribeVisibleTimeRangeChange(this.rangeHandler);
  }

  setBars(bars: readonly PriceBar[]): void {
    this.candles.setData(
      bars.map((b) => ({ time: ts(b.time), open: b.open, high: b.high, low: b.low, close: b.close })),
    );
  }

  setMarkers(markers: readonly ChartMarker[]): void {
    const mapped: SeriesMarker<Time>[] = [...markers]
      .sort((a, b) => a.time - b.time)
      .map((m) => ({
        id: m.id,
        time: ts(m.time),
        position: m.position === 'above' ? 'aboveBar' : 'belowBar',
        shape: m.shape,
        color: toneColor(this.palette, m.tone),
        text: m.text,
      }));
    this.markersApi.setMarkers(mapped);
  }

  setLines(lines: readonly PriceLine[]): void {
    for (const line of this.priceLines.values()) {
      this.candles.removePriceLine(line);
    }
    this.priceLines.clear();
    for (const l of lines) {
      this.priceLines.set(
        l.id,
        this.candles.createPriceLine({
          price: l.price,
          color: toneColor(this.palette, l.tone),
          lineStyle: l.dashed ? this.lib.LineStyle.Dashed : this.lib.LineStyle.Solid,
          lineWidth: 1,
          axisLabelVisible: !!l.label,
          title: l.label ?? '',
        }),
      );
    }
  }

  setBands(bands: readonly PriceBand[]): void {
    this.overlay.bands = [...bands];
    this.overlay.requestUpdate();
  }

  setVerticals(verticals: readonly VerticalMarker[]): void {
    this.overlay.verticals = [...verticals];
    this.overlay.requestUpdate();
  }

  setOverlays(overlays: readonly LineOverlay[]): void {
    for (const s of this.overlaySeries) {
      this.chart.removeSeries(s);
    }
    this.overlaySeries = overlays.map((o) => {
      const series = this.chart.addSeries(this.lib.LineSeries, {
        color: toneColor(this.palette, o.tone),
        lineWidth: 2,
        priceLineVisible: false,
        lastValueVisible: false,
        title: o.label ?? '',
      });
      series.setData(o.points.map((p) => ({ time: ts(p.time), value: p.value })));
      return series;
    });
  }

  setSubPanes(panes: readonly SubPane[]): void {
    for (const s of this.subSeries) {
      this.chart.removeSeries(s);
    }
    this.subSeries = panes.map((pane, index) => {
      const data = pane.points.map((p) => ({ time: ts(p.time), value: p.value }));
      if (pane.id === 'volume') {
        const s = this.chart.addSeries(this.lib.HistogramSeries, { color: this.palette.muted, priceFormat: { type: 'volume' } }, index + 1);
        s.setData(data);
        return s;
      }
      const s = this.chart.addSeries(this.lib.LineSeries, { color: this.palette.ai, lineWidth: 1 }, index + 1);
      s.setData(data);
      return s;
    });
  }

  setUtc(utc: boolean): void {
    this.utc = utc;
    this.chart.applyOptions(this.timeOptions());
  }

  setHeight(height: number): void {
    this.chart.resize(this.element.clientWidth, height);
  }

  applyPalette(palette: ChartPalette): void {
    this.palette = palette;
    this.overlay.palette = palette;
    this.chart.applyOptions(this.chartOptions(palette));
    this.candles.applyOptions(this.candleOptions(palette));
    this.overlay.requestUpdate();
  }

  destroy(): void {
    this.chart.unsubscribeClick(this.clickHandler);
    this.chart.unsubscribeCrosshairMove(this.crosshairHandler);
    this.chart.timeScale().unsubscribeVisibleTimeRangeChange(this.rangeHandler);
    this.candles.detachPrimitive(this.overlay);
    this.chart.remove();
  }

  private chartOptions(p: ChartPalette) {
    return {
      autoSize: true,
      layout: { background: { color: p.bg }, textColor: p.text },
      grid: { vertLines: { color: p.grid }, horzLines: { color: p.grid } },
      rightPriceScale: { borderColor: p.grid },
      timeScale: { borderColor: p.grid, timeVisible: true },
      ...this.timeOptions(),
    };
  }

  private candleOptions(p: ChartPalette) {
    return {
      upColor: p.up,
      downColor: p.down,
      borderUpColor: p.up,
      borderDownColor: p.down,
      wickUpColor: p.up,
      wickDownColor: p.down,
    };
  }

  private timeOptions() {
    const zone = this.utc ? 'UTC' : undefined;
    const format = (t: number): string =>
      new Date(t * 1000).toLocaleString('vi-VN', { timeZone: zone, hour12: false, day: '2-digit', month: '2-digit', hour: '2-digit', minute: '2-digit' });
    return {
      localization: { timeFormatter: (t: Time) => format(Number(t)) },
    };
  }
}
