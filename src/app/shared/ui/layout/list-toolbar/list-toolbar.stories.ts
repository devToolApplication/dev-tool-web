import type { Meta, StoryObj } from '@storybook/angular-vite';
import { ListToolbarComponent } from './list-toolbar.component';

const meta: Meta<ListToolbarComponent> = {
  title: 'Shared/UI/Layout/ListToolbar',
  component: ListToolbarComponent,
  args: {
    quickFilters: [
      { id: 'all', label: 'All' },
      { id: 'on', label: 'Enabled' },
      { id: 'off', label: 'Disabled' },
    ],
    quickValue: 'all',
    filters: [{ key: 'q', label: 'Search', type: 'text' }],
  },
};

export default meta;
type Story = StoryObj<ListToolbarComponent>;
export const WithQuickFilters: Story = {};
export const FiltersOnly: Story = { args: { quickFilters: [], filters: [{ key: 'q', label: 'Search', type: 'text' }] } };
export const Empty: Story = { args: { quickFilters: [], filters: [] } };
export const Disabled: Story = { args: { disabled: true } };
