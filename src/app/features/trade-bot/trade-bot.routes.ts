import type { Type } from '@angular/core';
import type { Routes, UrlMatcher } from '@angular/router';
import { permissionGuard } from '@core/auth/permission.guard';
import type { AppPermission } from '@core/auth/permission.service';
import { SetupDetailPage } from './pages/setup-detail/setup-detail.page';
import { SetupCreatePage } from './pages/setup-create/setup-create.page';
import { unsavedChangesGuard } from './unsaved-changes.guard';
import { RunReportPage } from './pages/run-report/run-report.page';
import { AiJobsListPage } from './pages/ai-jobs-list/ai-jobs-list.page';
import { AiJobDetailPage } from './pages/ai-job-detail/ai-job-detail.page';
import { DiscussionsPage } from './pages/discussions/discussions.page';
import { SetupsListPage } from './pages/setups-list/setups-list.page';
import { ChartPage } from './pages/chart/chart.page';
import { RulePreviewPage } from './pages/rule-preview/rule-preview.page';
import { SignalsPage } from './pages/signals/signals.page';
import { RulesPage } from './pages/rules/rules.page';
import { ExperimentsListPage } from './pages/experiments-list/experiments-list.page';
import { ExperimentDetailPage } from './pages/experiment-detail/experiment-detail.page';
import { InstrumentsPage } from './pages/instruments/instruments.page';
import { OperationsPage } from './pages/operations/operations.page';
import { RunComparePage } from './pages/run-compare/run-compare.page';

/** `rules` hoặc `rules/:code` (không khớp `rules/:code/preview`). */
export const rulesMatcher: UrlMatcher = (segments) => {
  if (segments[0]?.path !== 'rules' || segments.length > 2) return null;
  const code = segments[1];
  return code ? { consumed: segments, posParams: { code } } : { consumed: segments };
};

const READ: AppPermission[] = ['TRADE_BOT_READ'];
const CONFIG_WRITE: AppPermission[] = ['TRADE_BOT_CONFIG_WRITE'];
const OPERATE: AppPermission[] = ['TRADE_BOT_RUNTIME_OPERATE'];

function guarded(path: string, permissions: AppPermission[], title: string, component: Type<unknown>): Routes[number] {
  return {
    path,
    component,
    canActivate: [permissionGuard],
    data: { permissions, title },
  };
}

/** `setups/new` phải đứng trước `setups/:code`; `runs/compare` phải đứng trước `runs/:runId`. */
export const tradeBotRoutes: Routes = [
  { path: '', pathMatch: 'full', redirectTo: 'setups' },
  guarded('setups', READ, 'tradeBot.nav.setups', SetupsListPage),
  // `setups/new` phải đứng trước `setups/:code`.
  { ...guarded('setups/new', CONFIG_WRITE, 'tradeBot.setupCreate.title', SetupCreatePage), canDeactivate: [unsavedChangesGuard] },
  { ...guarded('setups/:code', READ, 'tradeBot.nav.setups', SetupDetailPage), canDeactivate: [unsavedChangesGuard] },
  guarded('runs/compare', READ, 'tradeBot.nav.compare', RunComparePage),
  guarded('runs/:runId', READ, 'tradeBot.nav.setups', RunReportPage),
  guarded('discussions', READ, 'tradeBot.nav.discussions', DiscussionsPage),
  guarded('ai-jobs', READ, 'tradeBot.nav.aiJobs', AiJobsListPage),
  guarded('ai-jobs/:id', READ, 'tradeBot.nav.aiJobs', AiJobDetailPage),
  guarded('chart', READ, 'tradeBot.nav.chart', ChartPage),
  guarded('signals', READ, 'tradeBot.nav.signals', SignalsPage),
  // Một route cho cả `rules` và `rules/:code` để trang master-detail không bị tạo lại khi đổi rule.
  { ...guarded('', READ, 'tradeBot.nav.rules', RulesPage), path: undefined, matcher: rulesMatcher },
  guarded('rules/:code/preview', READ, 'tradeBot.nav.rules', RulePreviewPage),
  guarded('experiments', READ, 'tradeBot.nav.experiments', ExperimentsListPage),
  guarded('experiments/:id', READ, 'tradeBot.nav.experiments', ExperimentDetailPage),
  guarded('instruments', READ, 'tradeBot.nav.instruments', InstrumentsPage),
  guarded('operations', OPERATE, 'tradeBot.nav.operations', OperationsPage),
];
