import { CommonModule } from '@angular/common';
import { NgModule } from '@angular/core';
import { RouterModule } from '@angular/router';
import { SharedModule } from '@shared/shared.module';
import { FormatRPipe } from './pipes/format-r.pipe';
import { AiJobButtonComponent } from './components/ai-job/ai-job-button.component';
import { AiJobPopoverComponent } from './components/ai-job/ai-job-popover.component';
import { AiJobStatusChipComponent } from './components/ai-job/ai-job-status-chip.component';
import { VerdictBadgeComponent } from './components/verdict/verdict-badge.component';
import { CheckChipRowComponent } from './components/verdict/check-chip-row.component';
import { MetricStripComponent } from './components/verdict/metric-strip.component';
import { MetricDeltaComponent } from './components/verdict/metric-delta.component';
import { EvidenceChipComponent } from './components/review/evidence-chip.component';
import { MdTextComponent } from './components/review/md-text.component';
import { ReviewChangeTagComponent } from './components/review/review-change-tag.component';
import { ThreadStatusBadgeComponent } from './components/thread/thread-status-badge.component';
import { AiAssessmentComponent } from './components/thread/ai-assessment.component';
import { SetupStatusBadgeComponent } from './components/setup/setup-status-badge.component';
import { SetupsKpisComponent } from './pages/setups-list/panels/setups-kpis.component';
import { LatestRunCellComponent } from './pages/setups-list/cells/latest-run-cell.component';
import { Live30dCellComponent } from './pages/setups-list/cells/live-30d-cell.component';
import { SetupCodeCellComponent } from './pages/setups-list/cells/setup-code-cell.component';
import { SetupsListPage } from './pages/setups-list/setups-list.page';
import { ApproveSetupDialog } from './pages/setup-detail/dialogs/approve-setup.dialog';
import { DisableSetupDialog } from './pages/setup-detail/dialogs/disable-setup.dialog';
import { JsonConfigEditorComponent } from './components/setup/json-config-editor/json-config-editor.component';
import { VersionTimelineComponent } from './pages/setup-detail/panels/version-timeline.component';
import { SetupDetailPage } from './pages/setup-detail/setup-detail.page';
import { SetupConfigTabComponent } from './pages/setup-detail/tabs/config-tab.component';
import { SetupNotesTabComponent } from './pages/setup-detail/tabs/notes-tab.component';
import { SetupOverviewTabComponent } from './pages/setup-detail/tabs/overview-tab.component';
import { SetupRunsTabComponent } from './pages/setup-detail/tabs/runs-tab.component';
import { ChartPage } from './pages/chart/chart.page';
import { ChartLayerPanelComponent } from './components/chart/chart-layer-panel.component';
import { LiveCandleFlagComponent } from './components/chart/live-candle-flag.component';
import { ParamFieldComponent } from './components/rule/param-form/param-field.component';
import { ParamFormComponent } from './components/rule/param-form/param-form.component';
import { ExitsPanelComponent } from './pages/setup-create/panels/exits-panel.component';
import { GeneralPanelComponent } from './pages/setup-create/panels/general-panel.component';
import { ConditionDetailComponent } from './components/rule/condition-editor/condition-detail.component';
import { ConditionListComponent } from './components/rule/condition-editor/condition-list.component';
import { ConditionSectionComponent } from './pages/setup-create/panels/condition-section.component';
import { SetupCreatePage } from './pages/setup-create/setup-create.page';
import { SaveRuleDialogComponent } from './pages/setup-create/panels/save-rule-dialog.component';
import { RuleBranchListComponent } from './components/rule/rule-branch-list.component';
import { RuleTreeViewComponent } from './components/rule/rule-tree-view.component';
import { RulePreviewPanelComponent } from './components/rule/rule-preview-panel.component';
import { RulePreviewPage } from './pages/rule-preview/rule-preview.page';
import { SignalsPage } from './pages/signals/signals.page';
import { SignalsFallbackBannerComponent } from './pages/signals/panels/fallback-banner.component';
import { LiveWarningsComponent } from './pages/signals/panels/live-warnings.component';
import { LiveVsBacktestComponent } from './pages/signals/panels/live-vs-backtest.component';
import { OpenSignalsComponent } from './pages/signals/panels/open-signals.component';
import { SignalHistoryComponent } from './pages/signals/panels/signal-history.component';
import { SignalChartDrawerComponent } from './pages/signals/panels/signal-chart-drawer.component';
import { SetupSignalsTabComponent } from './pages/signals/panels/setup-signals-tab.component';
import { RulesPage } from './pages/rules/rules.page';
import { RuleListComponent } from './pages/rules/panels/rule-list.component';
import { RuleDetailComponent } from './pages/rules/panels/rule-detail.component';
import { RuleCatalogComponent } from './pages/rules/panels/rule-catalog.component';
import { AiDraftComponent } from './components/ai-job/ai-draft.component';
import { ExploreIdeaComponent } from './components/ai-job/explore-idea.component';
import { AiDraftDialogComponent } from './components/ai-job/ai-draft-dialog/ai-draft-dialog.component';
import { ExperimentsListPage } from './pages/experiments-list/experiments-list.page';
import { ExperimentDetailPage } from './pages/experiment-detail/experiment-detail.page';
import { ExperimentBudgetComponent } from './pages/experiment-detail/panels/experiment-budget.component';
import { ExperimentLeaderboardComponent } from './pages/experiment-detail/panels/experiment-leaderboard.component';
import { ExperimentNotesComponent } from './pages/experiment-detail/panels/experiment-notes.component';
import { ExperimentDraftsComponent } from './pages/experiment-detail/panels/experiment-drafts.component';
import { ExploreIdeaDialogComponent } from './components/ai-job/explore-idea-dialog/explore-idea-dialog.component';
import { OperationsPage } from './pages/operations/operations.page';
import { OpsSummaryComponent } from './pages/operations/panels/ops-summary.component';
import { OpsWebsocketComponent } from './pages/operations/panels/ops-websocket.component';
import { OpsSyncComponent } from './pages/operations/panels/ops-sync.component';
import { OpsBackfillComponent } from './pages/operations/panels/ops-backfill.component';
import { OpsBacktestQueueComponent } from './pages/operations/panels/ops-backtest-queue.component';
import { OpsRunningAiJobsComponent } from './pages/operations/panels/ops-running-ai-jobs.component';
import { InstrumentsPage } from './pages/instruments/instruments.page';
import { InstrumentAttentionComponent } from './pages/instruments/panels/instrument-attention.component';
import { InstrumentDetailComponent } from './pages/instruments/panels/instrument-detail.component';
import { AddInstrumentDialog } from './pages/instruments/dialogs/add-instrument.dialog';
import { EditFeesDialog } from './pages/instruments/dialogs/edit-fees.dialog';
import { ResyncDialog } from './pages/instruments/dialogs/resync.dialog';
import { RunComparePage } from './pages/run-compare/run-compare.page';
import { CompareRunColumnComponent } from './pages/run-compare/panels/run-column.component';
import { CompareParamDiffComponent } from './pages/run-compare/panels/param-diff.component';
import { CompareEquityOverlayComponent } from './pages/run-compare/panels/equity-overlay.component';
import { CompareAiComponent } from './pages/run-compare/panels/ai-compare.component';
import { CompareWithDialog } from './pages/run-report/dialogs/compare-with.dialog';
import { tradeBotRoutes } from './trade-bot.routes';

// Selector prefix của feature: `tb-` (xem TRADE_BOT_SELECTOR_PREFIX).
import { RunReportPage } from './pages/run-report/run-report.page';
import { StickySentinelDirective } from './pages/run-report/sticky-sentinel.directive';
import { VerdictBoxComponent } from './components/verdict/verdict-box.component';
import { RunHeaderComponent } from './pages/run-report/panels/run-header.component';
import { RunCompactHeaderComponent } from './pages/run-report/panels/run-compact-header.component';
import { TradesTabComponent } from './pages/run-report/tabs/trades/trades-tab.component';
import { TradeChartComponent } from './components/trade/trade-chart.component';
import { TradeDetailDrawerComponent } from './components/trade/trade-detail-drawer.component';
import { DiscussionsPage } from './pages/discussions/discussions.page';
import { ThreadGroupComponent } from './pages/discussions/panels/thread-group.component';
import { ThreadFullscreenComponent } from './pages/discussions/mobile/thread-fullscreen.component';
import { AiJobsListPage } from './pages/ai-jobs-list/ai-jobs-list.page';
import { AiJobDetailPage } from './pages/ai-job-detail/ai-job-detail.page';
import { JobUsageComponent } from './pages/ai-job-detail/panels/job-usage.component';
import { JobHeaderComponent } from './pages/ai-job-detail/panels/job-header.component';
import { CallLogComponent } from './pages/ai-job-detail/panels/call-log.component';
import { JobResultComponent } from './pages/ai-job-detail/panels/job-result.component';
import { RunMetricsTabComponent } from './pages/run-report/tabs/metrics-tab.component';
import { RunInstrumentsTabComponent } from './pages/run-report/tabs/instruments-tab.component';
import { LossAnalysisTabComponent } from './pages/run-report/tabs/loss-analysis-tab.component';
import { ReviewTabComponent } from './pages/run-report/tabs/review/review-tab.component';
import { ReviewVersionSelectComponent } from './pages/run-report/tabs/review/review-version-select.component';
import { ReviewUpdateBannerComponent } from './pages/run-report/tabs/review/review-update-banner.component';
import { ReviewItemComponent } from './pages/run-report/tabs/review/review-item.component';
import { ReviewShortcutsHintComponent } from './pages/run-report/tabs/review/review-shortcuts-hint.component';
import { ThreadPanelComponent } from './pages/run-report/panels/thread-panel/thread-panel.component';
import { ThreadCardComponent } from './components/thread/thread-card.component';
import { ThreadComposerComponent } from './components/thread/thread-composer.component';
import { ResolveThreadDialogComponent } from './components/thread/resolve-thread-dialog.component';
@NgModule({
  declarations: [FormatRPipe, ParamFieldComponent, ParamFormComponent, GeneralPanelComponent, ExitsPanelComponent, ConditionListComponent, ConditionDetailComponent, ConditionSectionComponent, SaveRuleDialogComponent, SetupCreatePage, OperationsPage, OpsSummaryComponent, OpsWebsocketComponent, OpsSyncComponent, OpsBackfillComponent, OpsBacktestQueueComponent, OpsRunningAiJobsComponent, InstrumentsPage, InstrumentAttentionComponent, InstrumentDetailComponent, AddInstrumentDialog, EditFeesDialog, ResyncDialog, ExperimentsListPage, ExperimentDetailPage, ExperimentBudgetComponent, ExperimentLeaderboardComponent, ExperimentNotesComponent, ExperimentDraftsComponent, ExploreIdeaDialogComponent, ExploreIdeaComponent, RulesPage, RuleListComponent, RuleDetailComponent, RuleCatalogComponent, AiDraftDialogComponent, AiDraftComponent, SignalsPage, SignalsFallbackBannerComponent, LiveVsBacktestComponent, LiveWarningsComponent, OpenSignalsComponent, SignalHistoryComponent, SignalChartDrawerComponent, SetupSignalsTabComponent, RunComparePage, CompareRunColumnComponent, CompareParamDiffComponent, CompareEquityOverlayComponent, CompareAiComponent, CompareWithDialog, RuleBranchListComponent, RuleTreeViewComponent, RulePreviewPanelComponent, RulePreviewPage, ChartPage, ChartLayerPanelComponent, LiveCandleFlagComponent, ThreadPanelComponent, ThreadCardComponent, ThreadComposerComponent, ResolveThreadDialogComponent, ReviewTabComponent, ReviewVersionSelectComponent, ReviewUpdateBannerComponent, ReviewItemComponent, ReviewShortcutsHintComponent, RunReportPage, RunHeaderComponent, VerdictBoxComponent, RunCompactHeaderComponent, RunMetricsTabComponent, RunInstrumentsTabComponent, LossAnalysisTabComponent, TradesTabComponent, TradeChartComponent, TradeDetailDrawerComponent, DiscussionsPage, ThreadGroupComponent, ThreadFullscreenComponent, AiJobsListPage, AiJobDetailPage, JobHeaderComponent, JobUsageComponent, CallLogComponent, JobResultComponent, SetupDetailPage, SetupOverviewTabComponent, SetupRunsTabComponent, SetupConfigTabComponent, SetupNotesTabComponent, ApproveSetupDialog, DisableSetupDialog, JsonConfigEditorComponent, VersionTimelineComponent, SetupsListPage, SetupCodeCellComponent, LatestRunCellComponent, Live30dCellComponent, SetupsKpisComponent, AiJobButtonComponent, AiJobPopoverComponent, AiJobStatusChipComponent,
    VerdictBadgeComponent,
    CheckChipRowComponent,
    MetricStripComponent,
    MetricDeltaComponent,
    EvidenceChipComponent,
    MdTextComponent,
    ReviewChangeTagComponent,
    ThreadStatusBadgeComponent,
    AiAssessmentComponent,
    SetupStatusBadgeComponent,
  ],
  imports: [StickySentinelDirective, CommonModule, SharedModule, RouterModule.forChild(tradeBotRoutes)],
})
export class TradeBotModule {}
