import type { Meta, StoryObj } from '@storybook/angular-vite';
import { moduleMetadata } from '@storybook/angular-vite';
import { WorkflowModule } from '../../workflow.module';
import type { WorkflowTaskDto } from '@core/integrations/workflow-run-history/workflow-run-history.dto';
import { AiResultDrawerComponent } from './ai-result-drawer.component';

const task: WorkflowTaskDto = {
  taskId: 'task-1',
  status: 'COMPLETED',
  errorCode: null,
  errorMessage: null,
  provider: 'provider-a',
  model: 'model-a',
  createdAt: '2026-12-30T10:00:00Z',
  startedAt: '2026-12-30T10:00:01Z',
  finishedAt: '2026-12-30T10:00:02Z',
  prompt: '## Dữ liệu\n{"segments":[{"id":"s1","text":"Source sentence."}]}',
  outputSchema: { type: 'object' },
  result: { segments: [{ id: 's1', text: 'Translated sentence.' }] },
  rawText: null,
};

const meta: Meta<AiResultDrawerComponent> = {
  title: 'Workflow/AI Result Drawer',
  component: AiResultDrawerComponent,
  decorators: [moduleMetadata({ imports: [WorkflowModule] })],
  args: {
    open: true,
    runId: 'run-1',
    taskId: task.taskId,
    title: 'Translate chapter',
    block: 'translate',
    task,
  },
};

export default meta;
type Story = StoryObj<AiResultDrawerComponent>;

export const Completed: Story = {};
export const Running: Story = {
  args: { task: { ...task, status: 'RUNNING', result: null } },
};
export const Expired: Story = { args: { task: null, expired: true } };
export const LoadError: Story = { args: { task: null, error: 'Could not load this task.' } };
