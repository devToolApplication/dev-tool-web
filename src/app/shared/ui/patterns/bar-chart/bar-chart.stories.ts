import type { Meta, StoryObj } from '@storybook/angular-vite';
import { BarChartComponent } from './bar-chart.component';

const meta: Meta<BarChartComponent> = {
  title: 'Shared/Patterns/BarChart',
  component: BarChartComponent,
  args: {
    ariaLabel: 'Token usage by day',
    series: [
      { key: 'newInput', labelKey: 'New input', color: '--app-token-new' },
      { key: 'cachedInput', labelKey: 'Cached input', color: '--app-token-cache' },
      { key: 'output', labelKey: 'Output', color: '--app-token-output' },
    ],
    bars: [
      { label: 'Dec 30', values: { newInput: 70, cachedInput: 30, output: 20 }, valueText: '120' },
      { label: 'Dec 31', values: { newInput: 40, cachedInput: 15, output: 12 }, valueText: '67' },
      { label: 'Jan 1', values: { newInput: 0, cachedInput: 0, output: 0 }, valueText: '0' },
    ],
  },
};

export default meta;
type Story = StoryObj<BarChartComponent>;

export const Default: Story = {};
