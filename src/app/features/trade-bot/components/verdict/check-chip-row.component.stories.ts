import type { Meta, StoryObj } from '@storybook/angular-vite';
import { moduleMetadata } from '@storybook/angular-vite';
import { CheckChipRowComponent } from './check-chip-row.component';

const meta: Meta<CheckChipRowComponent> = {
  title: 'TradeBot/Verdict/CheckChipRow',
  component: CheckChipRowComponent,
  decorators: [moduleMetadata({ declarations: [CheckChipRowComponent] })],
  args: { checks: [{ key: 'totalTrades', value: 312, threshold: 100, op: 'GTE' }, { key: 'maxDrawdownPct', value: 24.3, threshold: 20, op: 'LTE' }, { key: 'cagrPct', value: 18, threshold: 15, op: 'GTE' }], compact: false },
};

export default meta;

type Story = StoryObj<CheckChipRowComponent>;

export const Full: Story = { args: {} };

export const Compact: Story = { args: { compact: true } };

export const AllPass: Story = { args: { checks: [{ key: 'totalTrades', value: 312, threshold: 100, op: 'GTE' }] } };
