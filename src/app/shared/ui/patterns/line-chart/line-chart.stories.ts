import type { Meta, StoryObj } from '@storybook/angular-vite';
import { LineChartComponent } from './line-chart.component';

const start = Date.UTC(2025, 0, 1) / 1000;
const points = (f: (i: number) => number) =>
  Array.from({ length: 60 }, (_, i) => ({ time: start + i * 86400, value: f(i) }));

const meta: Meta<LineChartComponent> = {
  title: 'Shared/UI/Patterns/LineChart',
  component: LineChartComponent,
  args: {
    height: 240,
    series: [
      { id: 'equity', label: 'Đường vốn', tone: 'primary', points: points((i) => 100 + i * 0.8 + Math.sin(i / 4) * 3) },
      { id: 'bench', label: 'Mốc so sánh', tone: 'muted', dashed: true, points: points((i) => 100 + i * 0.3) },
    ],
  },
};

export default meta;
type Story = StoryObj<LineChartComponent>;

export const TwoSeries: Story = {};
export const Sparkline: Story = { args: { compact: true, height: 48 } };
