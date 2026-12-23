import { DOCUMENT } from '@angular/common';
import { ChangeDetectionStrategy, Component, OnInit, computed, effect, inject, signal, untracked } from '@angular/core';
import { I18nService } from '@core/i18n/i18n.service';
import { environment } from '../../../../../enviroment/environment';
import { RunReportStore } from '../../stores/run-report.store';
import { ThreadsStore } from '../../stores/threads.store';
import { reviewItemAnchor } from '../../utils/anchor';
import type { Anchor } from '../../models/thread/thread.model';
import { anchorAsEvidence, anchoredItemId } from '../../utils/anchor';
import { evidenceTarget } from '../../utils/evidence-navigation';
import type { EvidenceTarget } from '../../utils/evidence-navigation';
import { TRADE_BOT_ROUTES } from '../../trade-bot.constants';
import { tradeFilterFor, type LossGroupRef } from './tabs/loss-analysis-tab.component';
import { RunReportNavigation } from './run-report.navigation';
import { parseRunTab, toHighlightWindow, toRunBreadcrumb, toRunProgress, toRunTabItems } from './run-report.vm';
import type { RunTab } from './run-report.vm';

@Component({
  selector: 'tb-run-report-page',
  standalone: false,
  changeDetection: ChangeDetectionStrategy.OnPush,
  providers: [RunReportStore, ThreadsStore, RunReportNavigation],
  templateUrl: './run-report.page.html',
  styleUrl: './run-report.page.css',
})
export class RunReportPage implements OnInit {
  protected readonly store = inject(RunReportStore);
  protected readonly threads = inject(ThreadsStore);
  private readonly nav = inject(RunReportNavigation);
  private readonly i18n = inject(I18nService);
  private readonly doc = inject(DOCUMENT);

  protected readonly routes = TRADE_BOT_ROUTES;
  protected readonly runId = this.nav.runId;
  private readonly query = this.nav.query;
  protected readonly queryGetter = this.nav.queryGetter;

  protected readonly tab = computed<RunTab>(() => parseRunTab(this.query()?.get('tab') ?? null));
  protected readonly run = this.store.run;
  protected readonly isActive = this.store.isActive;

  /** Header chính còn trong khung nhìn thì dải thu gọn ẩn. */
  protected readonly headerVisible = signal(true);
  protected readonly wide = signal(false);
  protected readonly discussOpen = signal(false);
  protected readonly highlightWindow = computed(() => toHighlightWindow(this.query()?.get('window') ?? null));
  protected readonly highlightInstrument = computed(() => this.query()?.get('instrument') ?? null);
  protected readonly highlightGroup = computed<LossGroupRef | null>(() => {
    const dimension = this.query()?.get('dimension');
    const bucket = this.query()?.get('bucket');
    return dimension && bucket ? { dimension, bucket } : null;
  });

  protected readonly discussLabel = computed(() => `${this.i18n.t('tradeBot.runReport.discuss')} (${this.threads.threads().length})`);
  protected readonly tabItems = computed(() => toRunTabItems(this.run(), this.isActive()));
  protected readonly progress = computed(() => toRunProgress(this.run(), this.isActive()));
  protected readonly breadcrumb = computed(() => toRunBreadcrumb(this.run(), this.runId()));

  protected readonly itemQuery = computed(() => this.query()?.get('item') ?? null);

  constructor() {
    effect(() => {
      const tab = this.tab();
      untracked(() => this.store.setTab(tab));
    });
    // Link từ hộp thảo luận (?thread=): chọn luồng khi danh sách đã tải; màn hẹp thì mở ngăn thảo luận.
    effect(() => {
      const id = this.query()?.get('thread') ?? null;
      const ready = !!this.run() && this.threads.threads().some((t) => t.id === id);
      if (!id || !ready || this.handledThread === id) return;
      untracked(() => {
        this.handledThread = id;
        this.threads.selectThread(id);
        if (!this.wide()) this.discussOpen.set(true);
      });
    });
    // Query → store (mở link có ?item=). Chiều ngược lại do `pickItem`/`stepItem` ghi URL, nên không có vòng lặp.
    effect(() => {
      const fromUrl = this.itemQuery();
      untracked(() => {
        if (fromUrl !== this.store.selectedItemId()) this.store.selectReviewItem(fromUrl);
      });
    });
  }

  /** Id luồng đã xử lý từ `?thread=` (mở một lần, không giành lại quyền chọn của người dùng). */
  private handledThread: string | null = null;

  ngOnInit(): void {
    this.reload();
  }

  protected reload(): void {
    this.store.load(this.runId());
    this.store.setTab(this.tab());
    this.threads.loadForRun(this.runId());
  }

  protected setTab(value: string): void {
    this.nav.setTab(value);
  }

  protected openTrades(query: Record<string, string>): void {
    this.nav.openTrades(query);
  }

  protected viewGroupTrades(ref: LossGroupRef): void {
    const filter = tradeFilterFor(ref);
    if (filter) this.nav.openTrades(filter);
  }

  /** Nhóm của một lệnh: mở tab phân tích lệnh thua và tô đúng nhóm. */
  protected viewLossGroup(ref: LossGroupRef): void {
    this.nav.openTrades({ tab: 'loss', dimension: ref.dimension, bucket: ref.bucket });
  }

  protected writeTradesQuery(q: Record<string, string | null>): void {
    this.nav.writeTradesQuery(q);
  }

  protected commentTrade(anchor: Anchor): void {
    this.threads.openComposer(anchor);
    if (!this.wide()) this.discussOpen.set(true);
  }

  protected commentGroup(ref: LossGroupRef): void {
    this.threads.openComposer({ type: 'LOSS_GROUP', ref: { dimension: ref.dimension, bucket: ref.bucket } });
    if (!this.wide()) this.discussOpen.set(true);
  }

  protected pickItem(id: string | null): void {
    this.store.selectReviewItem(id);
    this.nav.writeItem(this.store.selectedItemId());
  }

  protected stepItem(step: 1 | -1): void {
    if (step === 1) this.store.selectNextItem();
    else this.store.selectPrevItem();
    this.nav.writeItem(this.store.selectedItemId());
  }

  protected commentItem(id: string): void {
    this.pickItem(id);
    this.threads.openComposer(reviewItemAnchor(id, this.store.currentReview()?.id));
    if (!this.wide()) this.discussOpen.set(true);
  }

  protected navigateEvidence(target: EvidenceTarget): void {
    this.nav.toEvidence(target);
  }

  /** Chọn luồng đầu tiên mà review mới được cập nhật từ đó (banner "Xem comment đã dẫn tới thay đổi"). */
  protected viewTriggers(): void {
    const ids = this.store.currentReview()?.triggeredByThreadIds ?? [];
    const first = ids.find((id) => this.threads.threads().some((t) => t.id === id));
    if (first) this.threads.selectThread(first);
    if (!this.wide()) this.discussOpen.set(true);
  }

  /** Luồng được chọn ở khung thảo luận: nếu gắn ý review thì chọn cả ý và ghi `?item=`. */
  protected onThreadSelected(): void {
    this.nav.writeItem(this.store.selectedItemId());
  }

  protected onAnchorClick(a: Anchor): void {
    const item = anchoredItemId(a);
    if (item) {
      this.setTab('review');
      this.pickItem(item);
      return;
    }
    const e = anchorAsEvidence(a);
    const target = e ? evidenceTarget(e, this.runId()) : null;
    if (target) this.navigateEvidence(target);
  }

  protected approve(): void {
    const r = this.run();
    if (r) this.nav.toApprove(r);
  }

  protected readonly compareOpen = signal(false);
  protected readonly siblingRuns = this.store.siblingRuns;

  protected openCompare(): void {
    this.compareOpen.set(true);
    this.store.loadSiblingRuns();
  }

  protected compareWithRun(other: string): void {
    this.compareOpen.set(false);
    this.nav.toCompare(other);
  }

  protected openChart(instrumentId?: string): void {
    const r = this.run();
    if (r) this.nav.toChart(r, instrumentId);
  }

  protected report(): void {
    this.store.exportReport((reportId) => {
      this.doc.defaultView?.open(`${environment.apiUrl.tradeBotUrl}/reports/${encodeURIComponent(reportId)}`, '_blank', 'noopener');
    });
  }
}
