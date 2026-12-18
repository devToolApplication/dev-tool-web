import type { Meta, StoryObj } from '@storybook/angular-vite';
import { ListPageComponent } from './list-page.component';

const meta: Meta<ListPageComponent> = {
  title: 'Shared/UI/Patterns/ListPage',
  component: ListPageComponent,
  args: { title: 'listPage.demo.title', subtitle: 'listPage.demo.subtitle', layout: 'wide' },
  render: (args) => ({
    props: {
      ...args,
      config: { rowKey: (r: { id: string }) => r.id, columns: [{ key: 'name', header: 'Name', type: 'text', value: (r: { name: string }) => r.name }] },
      rows: [{ id: '1', name: 'Alpha' }, { id: '2', name: 'Beta' }],
    },
    template: `<app-list-page [title]="title" [subtitle]="subtitle" [layout]="layout" [config]="config" [rows]="rows" [clickableRows]="true"></app-list-page>`,
  }),
};
export default meta;
type Story = StoryObj<ListPageComponent>;
export const Default: Story = {};
