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
  output,
  signal,
  viewChild,
} from '@angular/core';
import { ThemeService } from '@core/theme/theme.service';
import { readChartPalette } from '../../../utils/theme-colors';
import { LightweightPriceChartAdapter } from './lightweight-price-chart.adapter';
import type { PriceChartAdapter, PriceChartCallbacks } from './lightweight-price-chart.adapter';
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

export type PriceChartAdapterFactory = (
  element: HTMLElement,
  palette: ChartPalette,
  callbacks: PriceChartCallbacks,
) => PriceChartAdapter;

/** Seam để thay adapter (test, storybook). Mặc định dùng lightweight-charts. */
export const PRICE_CHART_ADAPTER_FACTORY = new InjectionToken<PriceChartAdapterFactory>(
  'PRICE_CHART_ADAPTER_FACTORY',
  { providedIn: 'root', factory: () => (el, palette, cb) => new LightweightPriceChartAdapter(el, palette, cb) },
);

@Component({
  selector: 'app-price-chart',
  standalone: false,
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './price-chart.component.html',
  styleUrl: './price-chart.component.css',
})
export class PriceChartComponent {
  private readonly theme = inject(ThemeService);
  private readonly createAdapter = inject(PRICE_CHART_ADAPTER_FACTORY);
  private readonly destroyRef = inject(DestroyRef);
  private readonly host = viewChild.required<ElementRef<HTMLElement>>('host');

  readonly bars = input<readonly PriceBar[]>([]);
  readonly markers = input<readonly ChartMarker[]>([]);
  readonly lines = input<readonly PriceLine[]>([]);
  readonly bands = input<readonly PriceBand[]>([]);
  readonly overlays = input<readonly LineOverlay[]>([]);
  readonly verticals = input<readonly VerticalMarker[]>([]);
  readonly subPanes = input<readonly SubPane[]>([]);
  readonly utc = input(true);
  readonly height = input(420);
  readonly ariaLabel = input('shared.priceChart.label');

  readonly markerClick = output<string>();
  readonly visibleRangeChange = output<VisibleRange>();
  readonly crosshairMove = output<CrosshairInfo>();

  private readonly adapter = signal<PriceChartAdapter | null>(null);

  constructor() {
    afterNextRender(() => {
      const adapter = this.createAdapter(this.host().nativeElement, readChartPalette(), {
        onMarkerClick: (id) => this.markerClick.emit(id),
        onVisibleRange: (range) => this.visibleRangeChange.emit(range),
        onCrosshair: (info) => this.crosshairMove.emit(info),
      });
      this.adapter.set(adapter);
      this.destroyRef.onDestroy(() => adapter.destroy());
    });

    effect(() => this.adapter()?.setBars(this.bars()));
    effect(() => this.adapter()?.setMarkers(this.markers()));
    effect(() => this.adapter()?.setLines(this.lines()));
    effect(() => this.adapter()?.setBands(this.bands()));
    effect(() => this.adapter()?.setOverlays(this.overlays()));
    effect(() => this.adapter()?.setVerticals(this.verticals()));
    effect(() => this.adapter()?.setSubPanes(this.subPanes()));
    effect(() => this.adapter()?.setUtc(this.utc()));
    effect(() => this.adapter()?.setHeight(this.height()));
    // Đổi theme → vẽ lại bằng màu token mới, không cần tải lại trang.
    effect(() => {
      this.theme.mode();
      this.adapter()?.applyPalette(readChartPalette());
    });
  }
}
