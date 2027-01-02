import { describe, expect, it } from 'vitest';
import type { TokenUsageReport } from './token-usage.model';

describe('TokenUsageReport', () => {
  it('represents the shared report contract without optional collection fields', () => {
    const report: TokenUsageReport = {
      days: [],
      models: [],
      steps: [],
      providers: [],
      modelOptions: [],
      dataFrom: null,
    };

    expect(report).toEqual({ days: [], models: [], steps: [], providers: [], modelOptions: [], dataFrom: null });
  });
});
