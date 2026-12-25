import { convertToParamMap } from '@angular/router';
import { describe, expect, it } from 'vitest';
import { buildJobConfigsTableConfig, criteriaFromQuery, criteriaToQuery, enabledFilterValue } from './job-configs.vm';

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

  it('uses row actions gated by run and write permissions', () => {
    expect(buildJobConfigsTableConfig().rowActions?.map((action) => action.id)).toEqual([
      'run',
      'toggle',
      'history',
      'edit',
      'delete',
    ]);
  });

  it('selects OFF from enabled=false and gates actions independently', () => {
    const criteria = criteriaFromQuery(convertToParamMap({ enabled: 'false' }));
    expect(enabledFilterValue(criteria.enabled)).toBe('off');
    const config = buildJobConfigsTableConfig(false, false);
    expect(config.rowActions?.map((action) => action.visible?.({ code: 'job' } as never))).toEqual([
      false,
      false,
      undefined,
      false,
      false,
    ]);
  });
});
