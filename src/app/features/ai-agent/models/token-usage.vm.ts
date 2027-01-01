import type { StepRows, TokenUsageReport, TokenUsageTotals } from './token-usage.model';
import type { TokenUsageDay } from './token-usage.model';

export function totals(_report: TokenUsageReport): TokenUsageTotals {
  throw new Error('not implemented');
}

export function stepRows(
  _report: TokenUsageReport,
  _flowKey: string,
  _diagramNodeIds: readonly string[],
): StepRows {
  throw new Error('not implemented');
}

export function daysCsv(_days: readonly TokenUsageDay[]): string {
  throw new Error('not implemented');
}
