import type { Meta, StoryObj } from '@storybook/angular-vite';
import type { ChartMarker, PriceBand, PriceBar } from './price-chart.models';
import { PriceChartComponent } from './price-chart.component';

function makeBars(count = 120): PriceBar[] {
  const start = Date.UTC(2026, 10, 1) / 1000;
  let price = 100;
  return Array.from({ length: count }, (_, i) => {
    const drift = Math.sin(i / 9) * 2 + (i % 5 === 0 ? -1 : 0.6);
    const open = price;
    const close = open + drift;
    price = close;
    return { time: start + i * 3600, open, close, high: Math.max(open, close) + 1, low: Math.min(open, close) - 1 };
  });
}

const bars = makeBars();
const markers: ChartMarker[] = [
  { id: 'e1', time: bars[30].time, position: 'below', shape: 'arrowUp', tone: 'ok', text: 'Vào' },
  { id: 'x1', time: bars[50].time, position: 'above', shape: 'arrowDown', tone: 'bad', text: 'Thoát' },
];
const bands: PriceBand[] = [
  { id: 'z', from: bars[60].time, to: bars[90].time, top: 108, bottom: 100, tone: 'zone', label: 'Vùng' },
];

const meta: Meta<PriceChartComponent> = {
  title: 'Shared/UI/Patterns/PriceChart',
  component: PriceChartComponent,
  args: { bars, markers, bands, height: 360, utc: true },
};

export default meta;
type Story = StoryObj<PriceChartComponent>;

export const CandlesWithMarkersAndBand: Story = {};
export const Empty: Story = { args: { bars: [], markers: [], bands: [] } };
