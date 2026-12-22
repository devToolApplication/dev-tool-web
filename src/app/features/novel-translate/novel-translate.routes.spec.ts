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

  it('the old glossary address leads to the context page', () => {
    const route = novelTranslateRoutes.find((r) => r.path === 'novels/:novelId/glossary');
    expect(route?.redirectTo).toBe('novels/:novelId/context');
  });

  it('context route requires NOVEL_TRANSLATE_READ', () => {
    const route = novelTranslateRoutes.find((r) => r.path === 'novels/:novelId/context');
    expect(route?.canActivate).toEqual([permissionGuard]);
    expect(route?.data).toMatchObject({ permissions: ['NOVEL_TRANSLATE_READ'] });
  });
});

describe('chapter reading route', () => {
  it('requires NOVEL_TRANSLATE_READ', () => {
    const route = novelTranslateRoutes.find((r) => r.path === 'novels/:novelId/chapters/:chapterId');
    expect(route?.canActivate).toEqual([permissionGuard]);
    expect(route?.data).toMatchObject({ permissions: ['NOVEL_TRANSLATE_READ'] });
  });
});
