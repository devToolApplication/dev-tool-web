import type { AppLanguage } from '@core/i18n/i18n.service';

export interface TokenUsageValues {
  readonly inputTokens: number;
  readonly outputTokens: number;
  readonly cachedInputTokens: number;
}

export interface TokenUsageSummary extends TokenUsageValues {
  readonly totalTokens: number;
}

export function readTokenUsage(value: unknown): TokenUsageValues | null {
  if (!isRecord(value)) return null;

  const inputTokens = value['inputTokens'];
  const outputTokens = value['outputTokens'];
  const cachedInputTokens = value['cachedInputTokens'];
  if (
    !isTokenCount(inputTokens) ||
    !isTokenCount(outputTokens) ||
    !isTokenCount(cachedInputTokens)
  ) {
    return null;
  }

  return { inputTokens, outputTokens, cachedInputTokens };
}

export function summarizeTokenUsage(values: readonly unknown[]): TokenUsageSummary | null {
  let inputTokens = 0;
  let outputTokens = 0;
  let cachedInputTokens = 0;
  let foundUsage = false;

  for (const value of values) {
    const usage = readTokenUsage(value);
    if (!usage) continue;
    foundUsage = true;
    inputTokens += usage.inputTokens;
    outputTokens += usage.outputTokens;
    cachedInputTokens += usage.cachedInputTokens;
  }

  return foundUsage
    ? { inputTokens, outputTokens, cachedInputTokens, totalTokens: inputTokens + outputTokens }
    : null;
}

export function formatTokenCount(value: number, language: AppLanguage): string {
  return new Intl.NumberFormat(language === 'vi' ? 'vi-VN' : 'en-US', {
    maximumFractionDigits: 0,
  }).format(value);
}

function isTokenCount(value: unknown): value is number {
  return typeof value === 'number' && Number.isFinite(value) && value >= 0;
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}
