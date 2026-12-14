import type { Meta, StoryObj } from '@storybook/angular-vite';
import { moduleMetadata } from '@storybook/angular-vite';
import { MetricDeltaComponent } from './metric-delta.component';

const meta: Meta<MetricDeltaComponent> = {
  title: 'TradeBot/Verdict/MetricDelta',
  component: MetricDeltaComponent,
  decorators: [moduleMetadata({ declarations: [MetricDeltaComponent] })],
  args: { value: null, betterWhen: 'higher', digits: 1 },
};

export default meta;

type Story = StoryObj<MetricDeltaComponent>;

export const Better: Story = { args: { value: 2.4 } };

export const Worse: Story = { args: { value: -1.8 } };

export const LowerIsBetter: Story = { args: { value: 3, betterWhen: 'lower' } };

export const Flat: Story = { args: { value: 0 } };

export const FirstRun: Story = { args: { value: null } };
