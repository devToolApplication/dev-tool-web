import type { Meta, StoryObj } from '@storybook/angular-vite';
import { moduleMetadata } from '@storybook/angular-vite';
import { ThreadStatusBadgeComponent } from './thread-status-badge.component';

const meta: Meta<ThreadStatusBadgeComponent> = {
  title: 'TradeBot/Thread/ThreadStatusBadge',
  component: ThreadStatusBadgeComponent,
  decorators: [moduleMetadata({ declarations: [ThreadStatusBadgeComponent] })],
  args: { status: 'AWAITING_AI' },
};

export default meta;

type Story = StoryObj<ThreadStatusBadgeComponent>;

export const AwaitingAi: Story = { args: { status: 'AWAITING_AI' } };

export const AiReplied: Story = { args: { status: 'AI_REPLIED' } };

export const Resolved: Story = { args: { status: 'RESOLVED' } };
