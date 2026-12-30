import { describe, expect, it } from 'vitest';
import { permissionGuard } from '@core/auth/permission.guard';
import { novelTranslateRoutes } from './novel-translate.routes';

describe('novelTranslateRoutes', () => {
  it('mặc định chuyển tới novels', () => {
    expect(novelTranslateRoutes[0]).toMatchObject({ path: '', redirectTo: 'novels' });
  });

  it('novels được bảo vệ bằng permissionGuard và NOVEL_TRANSLATE_READ', () => {
    const route = novelTranslateRoutes.find((r) => r.path === 'novels');
    expect(route?.canActivate).toEqual([permissionGuard]);
    expect(route?.data).toMatchObject({ permissions: ['NOVEL_TRANSLATE_READ'] });
  });

  it('the chapter-translate action route requires NOVEL_TRANSLATE_EXECUTE', () => {
    const route = novelTranslateRoutes.find((r) => r.path === 'novels/:novelId');
    expect(route?.data?.['permissions']).toContain('NOVEL_TRANSLATE_EXECUTE');
  });

  it('recreates the novel detail component when its novel id changes', () => {
    expect(novelTranslateRoutes.find((r) => r.path === 'novels/:novelId')?.data?.['recreateOnParamChange']).toBe(true);
  });

  it('the old context and glossary addresses lead to the novel page, which now has those tabs', () => {
    for (const path of ['novels/:novelId/context', 'novels/:novelId/glossary']) {
      expect(novelTranslateRoutes.find((r) => r.path === path)?.redirectTo).toBe('novels/:novelId');
    }
  });
});

describe('chapter reading route', () => {
  it('requires NOVEL_TRANSLATE_READ', () => {
    const route = novelTranslateRoutes.find(
      (r) => r.path === 'novels/:novelId/chapters/:chapterId',
    );
    expect(route?.canActivate).toEqual([permissionGuard]);
    expect(route?.data).toMatchObject({ permissions: ['NOVEL_TRANSLATE_READ'] });
  });
});
