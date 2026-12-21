import { CommonModule } from '@angular/common';
import { NgModule } from '@angular/core';
import { RouterModule } from '@angular/router';
import { SharedModule } from '@shared/shared.module';
import { novelTranslateRoutes } from './novel-translate.routes';
import { NovelListPage } from './pages/novel-list/novel-list.page';
import { NovelDetailPage } from './pages/novel-detail/novel-detail.page';
import { GlossaryPage } from './pages/glossary/glossary.page';

@NgModule({
  declarations: [NovelListPage, NovelDetailPage, GlossaryPage],
  imports: [CommonModule, SharedModule, RouterModule.forChild(novelTranslateRoutes)],
})
export class NovelTranslateModule {}
