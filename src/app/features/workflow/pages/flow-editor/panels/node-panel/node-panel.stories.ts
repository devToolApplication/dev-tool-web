import type { Meta, StoryObj } from '@storybook/angular-vite';
import { moduleMetadata } from '@storybook/angular-vite';
import { DEMO_BLOCKS, DEMO_ROLES } from '../../../../api/demo/demo-catalog';
import { WorkflowModule } from '../../../../workflow.module';
import { NodePanelComponent } from './node-panel.component';

const meta: Meta<NodePanelComponent> = {
  title: 'Workflow/FlowEditor/NodePanel',
  component: NodePanelComponent,
  decorators: [moduleMetadata({ imports: [WorkflowModule] })],
  args: {
    vm: {
      node: { id: 'translate', kind: 'task', name: 'Dịch chương', block: 'translate', modelRole: 'translate', retry: null, maxRounds: null },
      block: DEMO_BLOCKS.find((block) => block.key === 'translate') ?? null,
      selectedEntry: { block: 'translate', kind: 'task', name: 'Dịch chương', description: 'AI dịch chương từ câu gốc.', group: 'Dịch' },
      choices: [],
      roles: DEMO_ROLES,
      fallbackRole: 'translate',
      routes: null,
    },
  },
};

export default meta;
type Story = StoryObj<NodePanelComponent>;

export const ConfiguredTask: Story = {};

export const UnassignedTask: Story = {
  args: {
    vm: {
      node: { id: 'new-task', kind: 'task', name: 'Khối mới', block: null, modelRole: null, retry: null, maxRounds: null },
      block: null,
      selectedEntry: null,
      choices: [{
        block: 'summary',
        kind: 'task',
        name: 'Tóm tắt chương',
        description: 'Tóm tắt để các chương sau dùng.',
        group: 'Ghi nhớ',
      }],
      roles: DEMO_ROLES,
      fallbackRole: null,
      routes: null,
    },
  },
};
