import { NgModule } from '@angular/core';
import { CommonModule } from '@angular/common';
import { RouterModule, Routes } from '@angular/router';

import { SharedModule } from '@shared/shared.module';
import { ForbiddenComponent } from './error/pages/forbidden/forbidden.component';
import { NotFoundComponent } from './error/pages/not-found/not-found.component';
import { errorRoutes } from './error/error.routes';
import { SETTINGS_ROUTE_PATH } from './settings/settings.constants';

const FEATURE_ROUTES: Routes = [
  { path: '', pathMatch: 'full', redirectTo: 'trade-bot' },
  {
    path: 'trade-bot',
    loadChildren: () => import('./trade-bot/trade-bot.module').then((m) => m.TradeBotModule),
  },
  {
    path: 'job-scheduler',
    loadChildren: () => import('./job-scheduler/job-scheduler.module').then((m) => m.JobSchedulerModule),
  },
  {
    path: 'tool-mcrs',
    loadChildren: () => import('./tool-mcrs/tool-mcrs.module').then((m) => m.ToolMcrsModule),
  },
  {
    path: 'ai-agent',
    loadChildren: () => import('./ai-agent/ai-agent.module').then((m) => m.AiAgentModule),
  },
  {
    path: 'file',
    loadChildren: () => import('./file/file.module').then((m) => m.FileModule),
  },
  {
    path: 'novel-translate',
    loadChildren: () => import('./novel-translate/novel-translate.module').then((m) => m.NovelTranslateModule),
  },
  {
    path: 'workflow',
    loadChildren: () => import('./workflow/workflow.module').then((m) => m.WorkflowModule),
  },
  {
    path: SETTINGS_ROUTE_PATH,
    loadChildren: () => import('./settings/settings.module').then((m) => m.SettingsModule),
  },
  ...errorRoutes,
  { path: '**', redirectTo: '404' },
];

const FEATURE_COMPONENTS = [ForbiddenComponent, NotFoundComponent];

@NgModule({
  declarations: [...FEATURE_COMPONENTS],
  imports: [CommonModule, RouterModule.forChild(FEATURE_ROUTES), SharedModule],
})
export class AppFeatureModule {}
