import { describe, expect, it } from 'vitest';
import { isCurrentJobRunsResponse, queryForStatusChange } from './job-runs-drawer.vm';

describe('job runs drawer view model', () => {
  it('resets to page zero when status changes', () => {
    expect(queryForStatusChange({ page: 4, size: 20, status: null }, 'FAILED')).toEqual({
      page: 0,
      size: 20,
      status: 'FAILED',
    });
  });

  it('rejects a response after the code or request changes', () => {
    expect(isCurrentJobRunsResponse(2, 3, 'job-a', 'job-a')).toBe(false);
    expect(isCurrentJobRunsResponse(3, 3, 'job-a', 'job-b')).toBe(false);
    expect(isCurrentJobRunsResponse(3, 3, 'job-b', 'job-b')).toBe(true);
  });
});
