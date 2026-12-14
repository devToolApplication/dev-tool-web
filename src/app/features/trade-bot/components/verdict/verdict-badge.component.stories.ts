import type { Meta, StoryObj } from '@storybook/angular-vite';
import { moduleMetadata } from '@storybook/angular-vite';
import { VerdictBadgeComponent } from './verdict-badge.component';

const meta: Meta<VerdictBadgeComponent> = {
  title: 'TradeBot/Verdict/VerdictBadge',
  component: VerdictBadgeComponent,
  decorators: [moduleMetadata({ declarations: [VerdictBadgeComponent] })],
  args: { pass: null, running: false, size: 'md' },
};

export default meta;

type Story = StoryObj<VerdictBadgeComponent>;

export const Passed: Story = { args: { pass: true } };

export const Failed: Story = { args: { pass: false } };

export const NoVerdict: Story = { args: { pass: null } };

export const Running: Story = { args: { running: true } };

export const Small: Story = { args: { pass: true, size: 'sm' } };
