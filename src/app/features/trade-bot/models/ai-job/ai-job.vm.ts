import type { AiJob } from './ai-job.model';
import type { AiJobType } from '../status';
import { AI_JOB_STATUS_META } from '../status';
import type { StatusMeta } from '../status';

export interface JobChipVm {
  readonly labelKey: string;
  readonly params: Readonly<Record<string, number>>;
  readonly variant: StatusMeta['variant'];
  readonly usageText: string;
}

const CHIP_LABEL: Record<AiJobType, string> = {
  REVIEW_RUN: 'tradeBot.aiJob.chip.REVIEW_RUN',
  REPLY_THREADS: 'tradeBot.aiJob.chip.REPLY_THREADS',
  COMPARE_RUNS: 'tradeBot.aiJob.chip.COMPARE_RUNS',
  DRAFT_RULE: 'tradeBot.aiJob.chip.DRAFT_RULE',
  EXPLORE_IDEA: 'tradeBot.aiJob.chip.EXPLORE_IDEA',
  CHAT_SESSION: 'tradeBot.aiJob.chip.CHAT_SESSION',
};

/** Ví dụ "AI đang trả lời · 9/80 lời gọi"; job có backtest thì "12/60 lời gọi · 3/20 backtest". */
export function toJobChipVm(job: Pick<AiJob, 'type' | 'status' | 'usage' | 'limits'>): JobChipVm {
  const active = job.status === 'QUEUED' || job.status === 'RUNNING';
  const params: Record<string, number> = { calls: job.usage.apiCalls, limit: job.limits.apiCalls };
  const hasBacktests = job.limits.backtests > 0;
  if (hasBacktests) {
    params['backtests'] = job.usage.backtests;
    params['backtestLimit'] = job.limits.backtests;
  }
  return {
    labelKey: active ? CHIP_LABEL[job.type] : AI_JOB_STATUS_META[job.status].labelKey,
    params,
    variant: AI_JOB_STATUS_META[job.status].variant,
    usageText: hasBacktests ? 'tradeBot.aiJob.usage.withBacktests' : 'tradeBot.aiJob.usage.calls',
  };
}
