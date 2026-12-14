import type { Meta, StoryObj } from '@storybook/angular-vite';
import { moduleMetadata } from '@storybook/angular-vite';
import { ReviewChangeTagComponent } from './review-change-tag.component';

const meta: Meta<ReviewChangeTagComponent> = {
  title: 'TradeBot/Review/ReviewChangeTag',
  component: ReviewChangeTagComponent,
  decorators: [moduleMetadata({ declarations: [ReviewChangeTagComponent] })],
  args: { change: 'UNCHANGED' },
};

export default meta;

type Story = StoryObj<ReviewChangeTagComponent>;

export const New: Story = { args: { change: 'NEW' } };

export const Edited: Story = { args: { change: 'EDITED' } };

export const Unchanged: Story = { args: { change: 'UNCHANGED' } };
