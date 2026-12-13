import type { Meta, StoryObj } from '@storybook/angular-vite';
import { ProgressMeterComponent } from './progress-meter.component';

const meta: Meta<ProgressMeterComponent> = {
  title: 'Shared/UI/Feedback/ProgressMeter',
  component: ProgressMeterComponent,
  args: { value: 40, max: 87, label: 'Đã chạy', tone: 'default', showValue: true },
};

export default meta;
type Story = StoryObj<ProgressMeterComponent>;

export const Default: Story = {};
export const Danger: Story = { args: { tone: 'danger', value: 80 } };
export const Ai: Story = { args: { tone: 'ai' } };
export const Indeterminate: Story = { args: { indeterminate: true } };
