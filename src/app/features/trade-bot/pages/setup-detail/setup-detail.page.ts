import { ChangeDetectionStrategy, Component, DestroyRef, OnInit, computed, effect, inject, signal, untracked } from '@angular/core';
import { takeUntilDestroyed, toSignal } from '@angular/core/rxjs-interop';
import { ActivatedRoute, Router } from '@angular/router';
import { Observable, map } from 'rxjs';
import { PermissionService } from '@core/auth/permission.service';
import { I18nService } from '@core/i18n/i18n.service';
import { ConfirmDialogService } from '@shared/ui/overlay/confirm-dialog/confirm-dialog.service';
import type { TableConfig } from '@shared/ui/patterns/table/table-config.model';
import { formatPercent, formatR, formatSigned } from '@shared/utils/number-format';
import { SetupsApiService } from '../../api/setups-api.service';
import type { Run } from '../../models/run/run.model';
import type { ValidationIssue } from '../../models/setup/setup.model';
import { SetupDetailStore } from '../../stores/setup-detail.store';
import { TRADE_BOT_ROUTES } from '../../trade-bot.constants';
import { toVersionTimelineVm } from './setup-detail.vm';

const TABS = ['overview', 'runs', 'config', 'signals', 'notes'] as const;
type Tab = (typeof TABS)[number];

@Component({
  selector: 'tb-setup-detail-page',
  standalone: false,
  changeDetection: ChangeDetectionStrategy.OnPush,
  providers: [SetupDetailStore],
  templateUrl: './setup-detail.page.html',
  styleUrl: './setup-detail.page.css',
})
export class SetupDetailPage implements OnInit {
  protected readonly store = inject(SetupDetailStore);
  private readonly route = inject(ActivatedRoute);
  private readonly router = inject(Router);
  private readonly permissions = inject(PermissionService);
  private readonly api = inject(SetupsApiService);
  private readonly confirm = inject(ConfirmDialogService);
  private readonly i18n = inject(I18nService);
  private readonly destroyRef = inject(DestroyRef);

  protected readonly routes = TRADE_BOT_ROUTES;
  protected readonly fmtPct = formatPercent;
  protected readonly fmtR = formatR;
  protected readonly fmtSigned = formatSigned;

  protected readonly code = toSignal(this.route.paramMap.pipe(map((p) => p.get('code') ?? '')), { initialValue: '' });
  protected readonly tab = toSignal(this.route.queryParamMap.pipe(map((q) => (TABS.includes(q.get('tab') as Tab) ? (q.get('tab') as Tab) : 'overview'))), { initialValue: 'overview' as Tab });
  protected readonly tabItems = computed(() => [
    { value: 'overview', label: 'tradeBot.setupDetail.tab.overview' },
    { value: 'runs', label: 'tradeBot.setupDetail.tab.runs', count: this.store.runs().length },
    { value: 'config', label: 'tradeBot.setupDetail.tab.config' },
    { value: 'signals', label: 'tradeBot.setupDetail.tab.signals' },
    { value: 'notes', label: 'tradeBot.setupDetail.tab.notes', count: this.store.notes().length },
  ]);

  protected readonly canWrite = computed(() => this.permissions.has('TRADE_BOT_CONFIG_WRITE'));
  protected readonly timeline = computed(() => toVersionTimelineVm(this.store.versions(), this.store.setup()?.approvedVersion ?? null));
  protected readonly approvedVersion = computed(() => this.store.versions().find((v) => v.version === this.store.setup()?.approvedVersion) ?? null);
  protected readonly latestDraft = computed(() => this.store.versions().find((v) => v.version === this.store.setup()?.latestVersion) ?? null);
  protected readonly approvedRun = computed<Run | null>(() => {
    const id = this.approvedVersion()?.approvedRunId;
    return this.store.runs().find((r) => r.runId === id) ?? null;
  });
  protected readonly latestNote = computed(() => this.store.notes()[0] ?? null);
  protected readonly recentRuns = computed(() => this.store.runs().slice(0, 4));

  protected readonly showApprove = signal(false);
  protected readonly showDisable = signal(false);
  protected readonly selectedKeys = signal<string[]>([]);

  protected readonly configVersion = signal<number | null>(null);
  protected readonly compareVersion = signal<number | null>(null);
  protected readonly diffMode = signal(false);
  protected readonly specs = signal<Record<number, unknown>>({});
  protected readonly editing = signal(false);
  protected readonly aiDraftOpen = signal(false);
  private readonly dirty = signal(false);
  /** Run đến từ nút "Duyệt…" ở báo cáo run: tự mở hộp duyệt một lần khi dữ liệu đã tải. */
  protected readonly approveRunId = toSignal(this.route.queryParamMap.pipe(map((q) => q.get('approveRun'))), { initialValue: null });
  private autoOpened = false;
  protected readonly editNoteId = signal<string | null>(null);
  protected readonly editNoteText = signal('');

  protected readonly versionOptions = computed(() => this.store.versions().map((v) => ({ label: `v${v.version}`, value: v.version })));
  protected readonly currentSpec = computed(() => this.specs()[this.configVersion() ?? -1] ?? null);
  protected readonly otherSpec = computed(() => this.specs()[this.compareVersion() ?? -1] ?? null);

  protected readonly runsConfig: TableConfig<Run> = {
    rowKey: (r) => r.runId,
    selection: { max: 2 },
    mobileLayout: 'cards',
    emptyTitle: 'tradeBot.setupDetail.runs.empty',
    columns: [
      { key: 'runId', header: 'tradeBot.setupDetail.runs.run', type: 'custom', customTemplateKey: 'run', mobilePriority: 1 },
      { key: 'version', header: 'tradeBot.setups.col.version', type: 'text', mono: true, value: (r) => `v${r.version}`, hideBelow: 'md' },
      { key: 'mode', header: 'tradeBot.setupDetail.runs.mode', type: 'text', value: (r) => this.i18n.t(`tradeBot.runMode.${r.mode}`), hideBelow: 'md' },
      { key: 'verdict', header: 'tradeBot.setupDetail.runs.verdict', type: 'custom', customTemplateKey: 'verdict', mobilePriority: 2 },
      { key: 'cagr', header: 'tradeBot.setups.col.cagr', type: 'number', align: 'end', value: (r) => (r.summary?.cagrPct == null ? null : formatPercent(r.summary.cagrPct)), mobilePriority: 3 },
      { key: 'dd', header: 'tradeBot.setups.col.drawdown', type: 'number', align: 'end', value: (r) => (r.summary?.maxDrawdownPct == null ? null : formatPercent(r.summary.maxDrawdownPct)), hideBelow: 'lg' },
    ],
  };

  constructor() {
    effect(() => {
      const ready = !!this.store.setup() && !this.store.isLoading();
      if (ready && this.approveRunId() && this.canWrite() && !this.autoOpened) {
        this.autoOpened = true;
        untracked(() => this.showApprove.set(true));
      }
    });
  }

  ngOnInit(): void {
    this.route.paramMap.pipe(takeUntilDestroyed(this.destroyRef)).subscribe((p) => {
      const code = p.get('code');
      if (code) this.store.load(code);
    });
  }

  protected canEditNote(n: { mine: boolean }): boolean {
    return n.mine || this.canWrite();
  }

  protected setTab(value: string): void {
    void this.router.navigate([], { relativeTo: this.route, queryParams: { tab: value === 'overview' ? null : value }, queryParamsHandling: 'merge' });
  }

  protected openConfig(diff = false): void {
    this.setTab('config');
    this.diffMode.set(diff);
    const versions = this.store.versions();
    const latest = versions[0]?.version ?? null;
    const approved = this.store.setup()?.approvedVersion ?? null;
    this.pickVersion(diff && approved ? approved : latest);
    if (diff) this.pickCompare(latest);
  }

  protected pickVersion(v: unknown): void {
    const version = Number(v);
    if (!Number.isFinite(version)) return;
    this.configVersion.set(version);
    this.loadSpec(version);
  }

  protected pickCompare(v: unknown): void {
    const version = Number(v);
    if (!Number.isFinite(version)) return;
    this.compareVersion.set(version);
    this.loadSpec(version);
  }

  private loadSpec(version: number): void {
    if (this.specs()[version] !== undefined) return;
    this.api.getVersion(this.code(), version).subscribe({ next: (d) => this.specs.update((s) => ({ ...s, [version]: d.spec })), error: () => undefined });
  }

  protected readonly validateFn = (spec: unknown): Observable<ValidationIssue[]> => this.api.validateSetup(spec);

  protected onAiDrafted(): void {
    this.aiDraftOpen.set(false);
    this.store.load(this.code());
  }

  protected onSaveDraft(spec: unknown): void {
    this.store.createDraft(spec).subscribe((v) => {
      if (v) {
        this.editing.set(false);
        this.dirty.set(false);
        this.pickVersion(v.version);
      }
    });
  }

  protected onDirty(d: boolean): void {
    this.dirty.set(d);
  }

  /** Dùng cho `canDeactivate`: còn thay đổi chưa lưu thì hỏi xác nhận. */
  hasUnsavedChanges(): boolean {
    return this.dirty();
  }

  async confirmLeave(): Promise<boolean> {
    if (!this.dirty()) return true;
    return this.confirm.confirm({ title: 'tradeBot.setupDetail.leave.title', message: 'tradeBot.setupDetail.leave.message', confirmText: 'tradeBot.setupDetail.leave.confirm', variant: 'warning' });
  }

  protected onApprove(e: { runId: string; reason: string }): void {
    const v = this.store.setup()?.latestVersion ?? 0;
    this.store.approve(v, e.runId, e.reason).subscribe((ok) => ok && this.showApprove.set(false));
  }

  protected onDisable(reason: string): void {
    this.store.disable(reason).subscribe((ok) => ok && this.showDisable.set(false));
  }

  protected openRun(run: Run): void {
    void this.router.navigateByUrl(TRADE_BOT_ROUTES.run(run.runId).path);
  }

  protected compareSelected(): void {
    const [a, b] = this.selectedKeys();
    const link = TRADE_BOT_ROUTES.compare(a, b);
    void this.router.navigate([link.path], { queryParams: link.queryParams });
  }

  protected startEditNote(id: string, text: string): void {
    this.editNoteId.set(id);
    this.editNoteText.set(text);
  }

  protected saveNote(): void {
    const id = this.editNoteId();
    if (id && this.editNoteText().trim()) this.store.updateNote(id, this.editNoteText().trim());
    this.editNoteId.set(null);
  }

  protected reload(): void {
    this.store.load(this.code());
  }
}
