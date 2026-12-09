import { ChangeDetectionStrategy, Component, DestroyRef, OnInit, computed, effect, inject, signal, untracked } from '@angular/core';
import { takeUntilDestroyed, toSignal } from '@angular/core/rxjs-interop';
import { ActivatedRoute, Router } from '@angular/router';
import { map } from 'rxjs';
import { I18nService } from '@core/i18n/i18n.service';
import { ToastService } from '@core/notifications/toast.service';
import { environment } from '../../../../../enviroment/environment';
import { RunsApiService } from '../../api/runs-api.service';
import type { ProgressState } from '@shared/ui/feedback/realtime-progress-bar/realtime-progress-bar.component';
import { AiJobsStore } from '../../stores/ai-jobs.store';
import { RunReportStore } from '../../stores/run-report.store';
import type { EvidenceTarget } from '../../utils/evidence-navigation';
import { TRADE_BOT_ROUTES } from '../../trade-bot.constants';
import type { LossGroupRef } from './tabs/loss-analysis-tab.component';
import { RUN_TABS, parseRunTab } from './run-report.vm';
import type { RunTab } from './run-report.vm';

export type PendingAnchor = { readonly type: 'REVIEW_ITEM'; readonly ref: string } | ({ readonly type: 'LOSS_GROUP' } & LossGroupRef);

@Component({
  selector: 'tb-run-report-page',
  standalone: false,
  changeDetection: ChangeDetectionStrategy.OnPush,
  providers: [RunReportStore],
  templateUrl: './run-report.page.html',
  styleUrl: './run-report.page.css',
})
export class RunReportPage implements OnInit {
  protected readonly store = inject(RunReportStore);
  private readonly route = inject(ActivatedRoute);
  private readonly router = inject(Router);
  private readonly api = inject(RunsApiService);
  private readonly toast = inject(ToastService);
  private readonly i18n = inject(I18nService);
  private readonly aiJobs = inject(AiJobsStore);
  private readonly destroyRef = inject(DestroyRef);

  protected readonly routes = TRADE_BOT_ROUTES;
  protected readonly runId = toSignal(this.route.paramMap.pipe(map((p) => p.get('runId') ?? '')), { initialValue: '' });
  private readonly query = toSignal(this.route.queryParamMap, { initialValue: this.route.snapshot?.queryParamMap });

  protected readonly tab = computed<RunTab>(() => parseRunTab(this.query()?.get('tab') ?? null));
  protected readonly run = this.store.run;
  protected readonly isActive = this.store.isActive;

  /** Header chính còn trong khung nhìn thì dải thu gọn ẩn. */
  protected readonly headerVisible = signal(true);
  protected readonly wide = signal(false);
  protected readonly discussOpen = signal(false);
  protected readonly reportBusy = signal(false);
  /** Chỗ gắn cho composer (Task 8) khi bấm "Comment" ở nhóm lệnh thua. */
  protected readonly pendingAnchor = signal<PendingAnchor | null>(null);

  protected readonly highlightWindow = computed(() => {
    const w = this.query()?.get('window');
    return w ? (/^\d+$/.test(w) ? `W${w}` : w) : null;
  });
  protected readonly highlightInstrument = computed(() => this.query()?.get('instrument') ?? null);
  protected readonly highlightGroup = computed<LossGroupRef | null>(() => {
    const dimension = this.query()?.get('dimension');
    const bucket = this.query()?.get('bucket');
    return dimension && bucket ? { dimension, bucket } : null;
  });

  protected readonly discussLabel = computed(() => `${this.i18n.t('tradeBot.runReport.discuss')} (${this.store.threadCount()})`);

  protected readonly tabItems = computed(() => {
    const locked = this.isActive() || this.run()?.status === 'FAILED';
    return RUN_TABS.map((value) => ({
      value,
      label: `tradeBot.runReport.tab.${value}`,
      disabled: locked && value !== 'review',
    }));
  });

  protected readonly progress = computed<ProgressState | null>(() => {
    const r = this.run();
    if (!r || !this.isActive()) return null;
    return { id: r.runId, status: r.status === 'QUEUED' ? 'queued' : 'running', percent: r.progressPct ?? 0, title: r.runId };
  });

  protected readonly breadcrumb = computed(() => {
    const r = this.run();
    const items: { label: string; routerLink?: string }[] = [{ label: 'tradeBot.nav.setups', routerLink: TRADE_BOT_ROUTES.setups }];
    if (r) items.push({ label: r.setupCode, routerLink: TRADE_BOT_ROUTES.setup(r.setupCode) });
    items.push({ label: this.runId() });
    return items;
  });

  protected readonly itemQuery = computed(() => this.query()?.get('item') ?? null);

  constructor() {
    effect(() => this.store.setTab(this.tab()));
    // Query → store (mở link có ?item=). Chiều ngược lại do `pickItem`/`stepItem` ghi URL, nên không có vòng lặp.
    effect(() => {
      const fromUrl = this.itemQuery();
      untracked(() => {
        if (fromUrl !== this.store.selectedItemId()) this.store.selectReviewItem(fromUrl);
      });
    });
  }

  ngOnInit(): void {
    this.reload();
    this.aiJobs.finished$
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe((j) => {
        if (j.type === 'REVIEW_RUN' && j.target['runId'] === this.runId() && j.status === 'SUCCEEDED') this.store.loadReviews(true);
      });
  }

  protected reload(): void {
    this.store.load(this.runId());
    this.store.setTab(this.tab());
  }

  protected setTab(value: string): void {
    void this.router.navigate([], { relativeTo: this.route, queryParams: { tab: value }, replaceUrl: false });
  }

  protected openTrades(query: Record<string, string>): void {
    void this.router.navigate([], { relativeTo: this.route, queryParams: { tab: 'trades', ...query } });
  }

  protected viewGroupTrades(ref: { dimension: string; bucket: string }): void {
    this.openTrades({ dimension: ref.dimension, bucket: ref.bucket });
  }

  protected commentGroup(ref: LossGroupRef): void {
    this.pendingAnchor.set({ type: 'LOSS_GROUP', ...ref });
    if (!this.wide()) this.discussOpen.set(true);
  }

  protected pickItem(id: string | null): void {
    this.store.selectReviewItem(id);
    this.writeItemToUrl();
  }

  protected stepItem(step: 1 | -1): void {
    if (step === 1) this.store.selectNextItem();
    else this.store.selectPrevItem();
    this.writeItemToUrl();
  }

  private writeItemToUrl(): void {
    void this.router.navigate([], { relativeTo: this.route, queryParams: { item: this.store.selectedItemId() }, queryParamsHandling: 'merge', replaceUrl: true });
  }

  protected commentItem(id: string): void {
    this.pendingAnchor.set({ type: 'REVIEW_ITEM', ref: id });
    if (!this.wide()) this.discussOpen.set(true);
  }

  protected navigateEvidence(target: EvidenceTarget): void {
    if (target.kind === 'link') {
      void this.router.navigate([target.link.path], { queryParams: target.link.queryParams ?? undefined });
    } else {
      this.openTrades({ trade: `${target.instrumentId}:${target.tradeNo}` });
    }
  }

  protected viewTriggers(): void {
    if (!this.wide()) this.discussOpen.set(true);
  }

  protected approve(): void {
    const r = this.run();
    if (r) void this.router.navigate([TRADE_BOT_ROUTES.setup(r.setupCode)], { queryParams: { tab: 'overview', approveRun: r.runId } });
  }

  protected report(): void {
    this.reportBusy.set(true);
    this.api.createReport(this.runId()).subscribe({
      next: ({ reportId }) => {
        this.reportBusy.set(false);
        window.open(`${environment.apiUrl.tradeBotUrl}/reports/${encodeURIComponent(reportId)}`, '_blank', 'noopener');
      },
      error: () => {
        this.reportBusy.set(false);
        this.toast.error('tradeBot.runReport.reportFailed');
      },
    });
  }
}
