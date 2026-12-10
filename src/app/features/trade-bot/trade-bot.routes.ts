import type { Type } from '@angular/core';
import type { Routes } from '@angular/router';
import { permissionGuard } from '@core/auth/permission.guard';
import type { AppPermission } from '@core/auth/permission.service';
import { SetupDetailPage } from './pages/setup-detail/setup-detail.page';
import { unsavedChangesGuard } from './unsaved-changes.guard';
import { RunReportPage } from './pages/run-report/run-report.page';
import { AiJobsListPage } from './pages/ai-jobs-list/ai-jobs-list.page';
import { AiJobDetailPage } from './pages/ai-job-detail/ai-job-detail.page';
import { DiscussionsPage } from './pages/discussions/discussions.page';
import { SetupsListPage } from './pages/setups-list/setups-list.page';
import { ChartPage } from './pages/chart/chart.page';
import { RulePreviewPage } from './pages/rule-preview/rule-preview.page';
import { SignalsPage } from './pages/signals/signals.page';
import { RunComparePage } from './pages/run-compare/run-compare.page';
import { TbComingSoonPage } from './pages/placeholder/coming-soon.page';

const READ: AppPermission[] = ['TRADE_BOT_READ'];
const OPERATE: AppPermission[] = ['TRADE_BOT_RUNTIME_OPERATE'];

function guarded(path: string, permissions: AppPermission[], title: string, component: Type<unknown> = TbComingSoonPage): Routes[number] {
  return {
    path,
    component,
    canActivate: [permissionGuard],
    data: { permissions, title },
  };
}

/** Màn thật thay `TbComingSoonPage` ở plan P4/P5. `runs/compare` phải đứng trước `runs/:runId`. */
export const tradeBotRoutes: Routes = [
  { path: '', pathMatch: 'full', redirectTo: 'setups' },
  guarded('setups', READ, 'tradeBot.nav.setups', SetupsListPage),
  { ...guarded('setups/:code', READ, 'tradeBot.nav.setups', SetupDetailPage), canDeactivate: [unsavedChangesGuard] },
  guarded('runs/compare', READ, 'tradeBot.nav.compare', RunComparePage),
  guarded('runs/:runId', READ, 'tradeBot.nav.setups', RunReportPage),
  guarded('discussions', READ, 'tradeBot.nav.discussions', DiscussionsPage),
  guarded('ai-jobs', READ, 'tradeBot.nav.aiJobs', AiJobsListPage),
  guarded('ai-jobs/:id', READ, 'tradeBot.nav.aiJobs', AiJobDetailPage),
  guarded('chart', READ, 'tradeBot.nav.chart', ChartPage),
  guarded('signals', READ, 'tradeBot.nav.signals', SignalsPage),
  guarded('rules', READ, 'tradeBot.nav.rules'),
  guarded('rules/:code', READ, 'tradeBot.nav.rules'),
  guarded('rules/:code/preview', READ, 'tradeBot.nav.rules', RulePreviewPage),
  guarded('experiments', READ, 'tradeBot.nav.experiments'),
  guarded('experiments/:id', READ, 'tradeBot.nav.experiments'),
  guarded('instruments', READ, 'tradeBot.nav.instruments'),
  guarded('operations', OPERATE, 'tradeBot.nav.operations'),
];
