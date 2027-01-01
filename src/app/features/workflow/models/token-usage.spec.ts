import { describe, expect, it } from 'vitest';
import { formatTokenCount, readTokenUsage, summarizeTokenUsage } from './token-usage';

describe('token usage', () => {
  it('aggregates recorded usage and ignores incomplete or malformed values', () => {
    expect(
      summarizeTokenUsage([
        { inputTokens: 12940, outputTokens: 1880, cachedInputTokens: 8192 },
        { inputTokens: '8760', outputTokens: 550, cachedInputTokens: 0 },
        null,
      ]),
    ).toEqual({
      inputTokens: 12940,
      outputTokens: 1880,
      cachedInputTokens: 8192,
      totalTokens: 14820,
    });
    expect(readTokenUsage({ inputTokens: 2, outputTokens: 3 })).toBeNull();
    expect(formatTokenCount(54475, 'vi')).toBe('54.475');
    expect(formatTokenCount(54475, 'en')).toBe('54,475');
  });
});
