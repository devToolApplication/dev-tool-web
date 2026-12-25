import type { Meta, StoryObj } from '@storybook/angular-vite';
import { QuickFiltersComponent } from './quick-filters.component';

const meta: Meta<QuickFiltersComponent> = {
  title: 'Shared/UI/Layout/QuickFilters',
  component: QuickFiltersComponent,
  args: {
    items: [
      { id: 'all', label: 'All' },
      { id: 'active', label: 'Active', count: 3 },
    ],
    value: 'all',
  },
};

export default meta;
type Story = StoryObj<QuickFiltersComponent>;
export const Default: Story = {};
export const Disabled: Story = { args: { disabled: true } };
