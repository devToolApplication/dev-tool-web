import type { Meta, StoryObj } from '@storybook/angular-vite';
import { moduleMetadata } from '@storybook/angular-vite';
import { LiveCandleFlagComponent } from './live-candle-flag.component';

const meta: Meta<LiveCandleFlagComponent> = {
  title: 'TradeBot/Chart/LiveCandleFlag',
  component: LiveCandleFlagComponent,
  decorators: [moduleMetadata({ declarations: [LiveCandleFlagComponent] })],
  args: { on: true, stale: false },
};

export default meta;

type Story = StoryObj<LiveCandleFlagComponent>;

export const Off: Story = { args: { on: false } };

export const Live: Story = { args: { on: true } };

export const Stale: Story = { args: { on: true, stale: true } };
