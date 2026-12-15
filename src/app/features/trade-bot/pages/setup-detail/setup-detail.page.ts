import { ChangeDetectionStrategy, Component, computed, effect, inject, signal, untracked } from '@angular/core';
import { toSignal } from '@angular/core/rxjs-interop';
import { ActivatedRoute, Router } from '@angular/router';
import { map } from 'rxjs';
import { PermissionService } from '@core/auth/permission.service';
import { ConfirmDialogService } from '@shared/ui/overlay/confirm-dialog/confirm-dialog.service';
import type { Run } from '../../models/run/run.model';
import { SetupDetailStore } from '../../stores/setup-detail.store';
import { TRADE_BOT_ROUTES } from '../../trade-bot.constants';
import { SETUP_TABS, parseSetupTab } from './setup-detail.vm';

@Component({
  selector: 'tb-setup-detail-page',
  standalone: false,
  changeDetection: ChangeDetectionStrategy.OnPush,
  providers: [SetupDetailStore],
  templateUrl: './setup-detail.page.html',
  styleUrl: './setup-detail.page.css',
})
export class SetupDetailPage {
  protected readonly store = inject(SetupDetailStore);
  private readonly route = inject(ActivatedRoute);
  private readonly router = inject(Router);
  private readonly permissions = inject(PermissionService);
  private readonly confirm = inject(ConfirmDialogService);

  protected readonly routes = TRADE_BOT_ROUTES;
  protected readonly code = toSignal(this.route.paramMap.pipe(map((p) => p.get('code') ?? '')), { initialValue: '' });
  protected readonly tab = toSignal(this.route.queryParamMap.pipe(map((q) => parseSetupTab(q.get('tab')))), { initialValue: 'overview' as const });
  /** Mở tab Cấu hình ở chế độ so sánh (từ nút "So sánh phiên bản" của tab Tổng quan). */
  protected readonly diffRequested = toSignal(this.route.queryParamMap.pipe(map((q) => q.get('diff') === '1')), { initialValue: false });
  /** Run đến từ nút "Duyệt…" ở báo cáo run: tự mở hộp duyệt một lần khi dữ liệu đã tải. */
  protected readonly approveRunId = toSignal(this.route.queryParamMap.pipe(map((q) => q.get('approveRun'))), { initialValue: null });

  protected readonly tabItems = computed(() =>
    SETUP_TABS.map((value) => ({
      value,
      label: `tradeBot.setupDetail.tab.${value}`,
      ...(value === 'runs' ? { count: this.store.runs().length } : {}),
      ...(value === 'notes' ? { count: this.store.notes().length } : {}),
    })),
  );
  protected readonly canWrite = computed(() => this.permissions.has('TRADE_BOT_CONFIG_WRITE'));
  protected readonly latestDraft = computed(() => this.store.versions().find((v) => v.version === this.store.setup()?.latestVersion) ?? null);
  protected readonly canApprove = computed(() => !!this.latestDraft() && this.latestDraft()?.status !== 'APPROVED');

  protected readonly showApprove = signal(false);
  protected readonly showDisable = signal(false);
  private readonly dirty = signal(false);
  private autoOpened = false;

  constructor() {
    effect(() => {
      const code = this.code();
      if (code) untracked(() => this.store.load(code));
    });
    effect(() => {
      const ready = !!this.store.setup() && !this.store.isLoading();
      if (ready && this.approveRunId() && this.canWrite() && !this.autoOpened) {
        this.autoOpened = true;
        untracked(() => this.showApprove.set(true));
      }
    });
  }

  protected clone(): void {
    const version = this.store.setup()?.latestVersion;
    if (!version) return;
    void this.router.navigate([TRADE_BOT_ROUTES.setupNew], { queryParams: { from: `${this.code()}@${version}` } });
  }

  protected setTab(value: string): void {
    void this.router.navigate([], { relativeTo: this.route, queryParams: { tab: value === 'overview' ? null : value, diff: null }, queryParamsHandling: 'merge' });
  }

  protected openConfigDiff(): void {
    void this.router.navigate([], { relativeTo: this.route, queryParams: { tab: 'config', diff: '1' }, queryParamsHandling: 'merge' });
  }

  protected openRun(run: Run): void {
    void this.router.navigateByUrl(TRADE_BOT_ROUTES.run(run.runId).path);
  }

  protected compareRuns([a, b]: readonly [string, string]): void {
    const link = TRADE_BOT_ROUTES.compare(a, b);
    void this.router.navigate([link.path], { queryParams: link.queryParams });
  }

  protected onApprove(e: { runId: string; reason: string }): void {
    const version = this.store.setup()?.latestVersion ?? 0;
    this.store.approve(version, e.runId, e.reason).subscribe((ok) => ok && this.showApprove.set(false));
  }

  protected onDisable(reason: string): void {
    this.store.disable(reason).subscribe((ok) => ok && this.showDisable.set(false));
  }

  protected onDirty(d: boolean): void {
    this.dirty.set(d);
  }

  protected reload(): void {
    this.store.load(this.code());
  }

  /** Dùng cho `canDeactivate`: còn thay đổi chưa lưu thì hỏi xác nhận. */
  hasUnsavedChanges(): boolean {
    return this.dirty();
  }

  async confirmLeave(): Promise<boolean> {
    if (!this.dirty()) return true;
    return this.confirm.confirm({ title: 'tradeBot.setupDetail.leave.title', message: 'tradeBot.setupDetail.leave.message', confirmText: 'tradeBot.setupDetail.leave.confirm', variant: 'warning' });
  }
}
