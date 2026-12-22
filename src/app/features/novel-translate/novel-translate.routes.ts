import type { Type } from '@angular/core';
import type { Routes } from '@angular/router';
import { permissionGuard } from '@core/auth/permission.guard';
import type { AppPermission } from '@core/auth/permission.service';
import { NovelListPage } from './pages/novel-list/novel-list.page';
import { NovelDetailPage } from './pages/novel-detail/novel-detail.page';
import { ChapterReadingPage } from './pages/chapter-reading/chapter-reading.page';
import { ContextPage } from './pages/context/context.page';
import { SourceSearchPage } from './pages/source-search/source-search.page';

export const NOVEL_TRANSLATE_READ: AppPermission[] = ['NOVEL_TRANSLATE_READ'];

function guarded(path: string, permissions: AppPermission[], title: string, component: Type<unknown>, permissionsMode?: 'all' | 'any'): Routes[number] {
  return {
    path,
    component,
    canActivate: [permissionGuard],
    data: { permissions, title, ...(permissionsMode ? { permissionsMode } : {}) },
  };
}

export const novelTranslateRoutes: Routes = [
  { path: '', pathMatch: 'full', redirectTo: 'novels' },
  guarded('novels', NOVEL_TRANSLATE_READ, 'novelTranslate.nav.novels', NovelListPage),
  guarded(
    'novels/:novelId',
    ['NOVEL_TRANSLATE_READ', 'NOVEL_TRANSLATE_EXECUTE'],
    'novelTranslate.chapters.title',
    NovelDetailPage,
    'any',
  ),
  guarded('novels/:novelId/chapters/:chapterId', NOVEL_TRANSLATE_READ, 'novelTranslate.reading.title', ChapterReadingPage),
  guarded('novels/:novelId/context', NOVEL_TRANSLATE_READ, 'novelTranslate.context.title', ContextPage),
  { path: 'novels/:novelId/glossary', redirectTo: 'novels/:novelId/context' },
  guarded('source-search', NOVEL_TRANSLATE_READ, 'novelTranslate.sourceSearch.title', SourceSearchPage),
];
