import type { Meta, StoryObj } from '@storybook/angular-vite';
import { moduleMetadata } from '@storybook/angular-vite';
import { SetupStatusBadgeComponent } from './setup-status-badge.component';

const meta: Meta<SetupStatusBadgeComponent> = {
  title: 'TradeBot/Setup/SetupStatusBadge',
  component: SetupStatusBadgeComponent,
  decorators: [moduleMetadata({ declarations: [SetupStatusBadgeComponent] })],
  args: { status: 'DRAFT' },
};

export default meta;

type Story = StoryObj<SetupStatusBadgeComponent>;

export const Draft: Story = { args: { status: 'DRAFT' } };

export const Approved: Story = { args: { status: 'APPROVED' } };

export const Disabled: Story = { args: { status: 'DISABLED' } };
