import type { Meta, StoryObj } from '@storybook/angular-vite';
import { moduleMetadata } from '@storybook/angular-vite';
import { WorkflowModule } from '../../../../workflow.module';
import { CheckBarComponent } from './check-bar.component';

const meta: Meta<CheckBarComponent> = {
  title: 'Workflow/FlowEditor/CheckBar',
  component: CheckBarComponent,
  decorators: [moduleMetadata({ imports: [WorkflowModule] })],
  args: { lines: [] },
};

export default meta;
type Story = StoryObj<CheckBarComponent>;

export const Valid: Story = {};

export const Invalid: Story = {
  args: {
    lines: [{
      key: 'workflow.check.problem.unknown_block',
      params: { name: 'Tóm tắt chương', item: 'Khối cũ' },
      elementId: 'summary',
    }],
  },
};
