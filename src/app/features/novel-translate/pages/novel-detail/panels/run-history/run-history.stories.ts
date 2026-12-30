import type { Meta, StoryObj } from '@storybook/angular-vite';
import { moduleMetadata } from '@storybook/angular-vite';
import { SharedModule } from '@shared/shared.module';
import { RunHistoryComponent } from './run-history.component';

const run = {
  runId: 'run-1',
  flowKey: 'translation.chapter',
  version: 3,
  status: 'DONE',
  reason: 'COMPLETED',
  createdAt: '2026-12-30T10:00:00Z',
  finishedAt: '2026-12-30T10:02:05Z',
  waitingReason: null,
  waitingUntil: null,
} as const;

const meta: Meta<RunHistoryComponent> = {
  title: 'Novel Translate/Run History',
  component: RunHistoryComponent,
  decorators: [moduleMetadata({ imports: [SharedModule] })],
  args: { open: true, chapterTitle: 'Chương 61', runs: [run] },
};

export default meta;
type Story = StoryObj<RunHistoryComponent>;

export const Runs: Story = {};

export const Loading: Story = { args: { loading: true, runs: [] } };

export const Empty: Story = { args: { runs: [] } };

export const Error: Story = { args: { error: 'Could not load chapter history.', runs: [] } };
