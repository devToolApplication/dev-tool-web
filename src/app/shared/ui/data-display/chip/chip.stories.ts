import type { Meta, StoryObj } from '@storybook/angular-vite';
import { ChipComponent } from './chip.component';

const meta: Meta<ChipComponent> = {
  title: 'Shared/UI/DataDisplay/Chip',
  component: ChipComponent,
  args: { label: 'mfeBeforeLoss ≥ 0.5R', variant: 'default' },
};

export default meta;
type Story = StoryObj<ChipComponent>;

export const Default: Story = {};

export const Variants: Story = {
  render: () => ({
    template: `<div class="flex flex-wrap gap-2">
      <app-chip label="default"></app-chip>
      <app-chip label="volRegime = HIGH" variant="link"></app-chip>
      <app-chip label="đạt" variant="success" [dot]="true"></app-chip>
      <app-chip label="trượt" variant="danger"></app-chip>
      <app-chip label="cảnh báo" variant="warning"></app-chip>
      <app-chip label="AI" variant="ai" [count]="3"></app-chip>
      <app-chip label="bỏ được" [removable]="true"></app-chip>
      <app-chip label="đã chọn" [interactive]="true" [selected]="true"></app-chip>
      <app-chip label="khoá" [interactive]="true" [disabled]="true"></app-chip>
    </div>`,
  }),
};
