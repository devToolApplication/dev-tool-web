import type { Meta, StoryObj } from '@storybook/angular-vite';
import { moduleMetadata } from '@storybook/angular-vite';
import { AiJobStatusChipComponent } from './ai-job-status-chip.component';

const meta: Meta<AiJobStatusChipComponent> = {
  title: 'TradeBot/AiJob/AiJobStatusChip',
  component: AiJobStatusChipComponent,
  decorators: [moduleMetadata({ declarations: [AiJobStatusChipComponent] })],
  args: { job: { ...{ id: 'j1', type: 'REVIEW_RUN', target: {}, targetKey: 'k', note: null, limits: { apiCalls: 40, backtests: 4 }, usage: { apiCalls: 12, backtests: 1 }, lastStep: 'Đọc trades', resultLinks: [], errorCode: null, errorMessage: null, createdBy: 'an', createdAt: '', startedAt: null, finishedAt: null }, status: 'RUNNING' } },
};

export default meta;

type Story = StoryObj<AiJobStatusChipComponent>;

export const Queued: Story = { args: { job: { ...{ id: 'j1', type: 'REVIEW_RUN', target: {}, targetKey: 'k', note: null, limits: { apiCalls: 40, backtests: 4 }, usage: { apiCalls: 12, backtests: 1 }, lastStep: 'Đọc trades', resultLinks: [], errorCode: null, errorMessage: null, createdBy: 'an', createdAt: '', startedAt: null, finishedAt: null }, status: 'QUEUED' } } };

export const Running: Story = { args: { job: { ...{ id: 'j1', type: 'REVIEW_RUN', target: {}, targetKey: 'k', note: null, limits: { apiCalls: 40, backtests: 4 }, usage: { apiCalls: 12, backtests: 1 }, lastStep: 'Đọc trades', resultLinks: [], errorCode: null, errorMessage: null, createdBy: 'an', createdAt: '', startedAt: null, finishedAt: null }, status: 'RUNNING' } } };

export const Succeeded: Story = { args: { job: { ...{ id: 'j1', type: 'REVIEW_RUN', target: {}, targetKey: 'k', note: null, limits: { apiCalls: 40, backtests: 4 }, usage: { apiCalls: 12, backtests: 1 }, lastStep: 'Đọc trades', resultLinks: [], errorCode: null, errorMessage: null, createdBy: 'an', createdAt: '', startedAt: null, finishedAt: null }, status: 'SUCCEEDED' } } };

export const Failed: Story = { args: { job: { ...{ id: 'j1', type: 'REVIEW_RUN', target: {}, targetKey: 'k', note: null, limits: { apiCalls: 40, backtests: 4 }, usage: { apiCalls: 12, backtests: 1 }, lastStep: 'Đọc trades', resultLinks: [], errorCode: null, errorMessage: null, createdBy: 'an', createdAt: '', startedAt: null, finishedAt: null }, status: 'FAILED' } } };

export const Stopped: Story = { args: { job: { ...{ id: 'j1', type: 'REVIEW_RUN', target: {}, targetKey: 'k', note: null, limits: { apiCalls: 40, backtests: 4 }, usage: { apiCalls: 12, backtests: 1 }, lastStep: 'Đọc trades', resultLinks: [], errorCode: null, errorMessage: null, createdBy: 'an', createdAt: '', startedAt: null, finishedAt: null }, status: 'STOPPED' } } };

export const TimedOut: Story = { args: { job: { ...{ id: 'j1', type: 'REVIEW_RUN', target: {}, targetKey: 'k', note: null, limits: { apiCalls: 40, backtests: 4 }, usage: { apiCalls: 12, backtests: 1 }, lastStep: 'Đọc trades', resultLinks: [], errorCode: null, errorMessage: null, createdBy: 'an', createdAt: '', startedAt: null, finishedAt: null }, status: 'TIMED_OUT' } } };
