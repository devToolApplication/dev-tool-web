import { convertToParamMap } from '@angular/router';
import { describe, expect, it } from 'vitest';
import { buildJobConfigsTableConfig, criteriaFromQuery, criteriaToQuery } from './job-configs.vm';

describe('job config list view model', () => {
  it('parses filters and pagination from query params', () => {
    expect(
      criteriaFromQuery(
        convertToParamMap({
          keyword: ' nightly ',
          enabled: 'false',
          lastStatus: 'FAILED',
          page: '2',
          size: '20',
        }),
      ),
    ).toEqual({ keyword: 'nightly', enabled: false, lastStatus: 'FAILED', page: 2, size: 20 });
    expect(
      criteriaFromQuery(convertToParamMap({ enabled: 'bad', lastStatus: 'UNKNOWN', page: '-2' })),
    ).toMatchObject({ enabled: null, lastStatus: null, page: 0, size: 10 });
  });

  it('clears defaults from query output and makes a mobile card table', () => {
    expect(
      criteriaToQuery({ page: 0, size: 10, keyword: null, enabled: null, lastStatus: null }),
    ).toEqual({ keyword: null, enabled: null, lastStatus: null, page: null, size: null });
    expect(buildJobConfigsTableConfig().mobileLayout).toBe('cards');
  });
});
