import { convertToParamMap } from '@angular/router';
import { describe, expect, it } from 'vitest';
import { buildServiceTargetsTableConfig, criteriaFromQuery, SERVICE_TARGETS_PAGE_SIZE } from './service-targets.vm';

describe('criteriaFromQuery', () => {
  it('đọc keyword/enabled/page/size từ query', () => {
    expect(criteriaFromQuery(convertToParamMap({ keyword: ' bot ', enabled: 'true', page: '2', size: '20' }))).toEqual({ keyword: 'bot', enabled: true, page: 2, size: 20 });
  });

  it('mặc định page=0, size=10, không lọc', () => {
    expect(criteriaFromQuery(convertToParamMap({}))).toEqual({ keyword: null, enabled: null, page: 0, size: SERVICE_TARGETS_PAGE_SIZE });
    expect(SERVICE_TARGETS_PAGE_SIZE).toBe(10);
  });

  it('giá trị rác rơi về mặc định', () => {
    expect(criteriaFromQuery(convertToParamMap({ enabled: 'maybe', page: '-3', size: 'abc' }))).toMatchObject({ enabled: null, page: 0, size: 10 });
    expect(criteriaFromQuery(convertToParamMap({ enabled: 'false' })).enabled).toBe(false);
  });
});

describe('buildServiceTargetsTableConfig', () => {
  it('có cột service, base URL, xác thực, trạng thái, kết nối, thao tác', () => {
    const config = buildServiceTargetsTableConfig();
    expect(config.columns.map((c) => c.key)).toEqual(['service', 'baseUrl', 'auth', 'status', 'connection', 'actions']);
    expect(config.rowKey({ code: 'x' } as never)).toBe('x');
  });
});
