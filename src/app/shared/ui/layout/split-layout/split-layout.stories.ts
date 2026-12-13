import type { Meta, StoryObj } from '@storybook/angular-vite';
import { SplitLayoutComponent } from './split-layout.component';

const meta: Meta<SplitLayoutComponent> = {
  title: 'Shared/UI/Layout/SplitLayout',
  component: SplitLayoutComponent,
  args: { asideWidth: 'md', breakpoint: 'xl', stickyAside: true },
};

export default meta;
type Story = StoryObj<SplitLayoutComponent>;

export const Default: Story = {
  render: (args) => ({
    props: args,
    template: `<app-split-layout [asideWidth]="asideWidth" [breakpoint]="breakpoint" [stickyAside]="stickyAside">
      <div split-main class="app-bg-surface p-4">Nội dung chính</div>
      <div split-aside class="app-bg-surface p-4">Cột phụ</div>
    </app-split-layout>`,
  }),
};
