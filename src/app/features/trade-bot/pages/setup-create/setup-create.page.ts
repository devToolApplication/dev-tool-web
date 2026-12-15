import { BreakpointObserver } from '@angular/cdk/layout';
import { ChangeDetectionStrategy, Component, computed, effect, inject, untracked } from '@angular/core';
import { toSignal } from '@angular/core/rxjs-interop';
import { Router } from '@angular/router';
import { map } from 'rxjs';
import { ConfirmDialogService } from '@shared/ui/overlay/confirm-dialog/confirm-dialog.service';
import type { ConditionNode } from '../../models/setup/setup-draft.model';
import { ManualSetupStore } from '../../stores/manual-setup.store';
import { TRADE_BOT_ROUTES } from '../../trade-bot.constants';
import { exitIssueMap, topIssues } from './setup-create.vm';

/** Trang tạo setup thủ công: ghép khối Chung, Điều kiện, Thoát lệnh; nghiệp vụ nằm ở `ManualSetupStore`. */
@Component({
  selector: 'tb-setup-create-page',
  standalone: false,
  changeDetection: ChangeDetectionStrategy.OnPush,
  providers: [ManualSetupStore],
  templateUrl: './setup-create.page.html',
})
export class SetupCreatePage {
  protected readonly store = inject(ManualSetupStore);
  private readonly router = inject(Router);
  private readonly confirm = inject(ConfirmDialogService);
  protected readonly routes = TRADE_BOT_ROUTES;
  protected readonly wide = toSignal(inject(BreakpointObserver).observe('(min-width: 1024px)').pipe(map((s) => s.matches)), { initialValue: false });

  private readonly baseline = this.store.draft();
  protected readonly loadFailed = computed(() => this.store.error() !== null && this.store.catalog().length === 0);
  protected readonly ready = computed(() => this.store.exitTypes() !== null && this.store.catalog().length > 0);
  protected readonly exitIssues = computed(() => exitIssueMap(this.store.issues()));
  protected readonly headIssues = computed(() => topIssues(this.store.issues()));
  protected readonly localMessages = computed(() => this.store.localIssues().map((i) => i.messageKey));

  constructor() {
    this.store.loadCatalog();
    effect(() => {
      const code = this.store.savedCode();
      if (code) untracked(() => void this.router.navigateByUrl(TRADE_BOT_ROUTES.setup(code)));
    });
  }

  protected onRoot(root: ConditionNode | null): void {
    this.store.updateCondition(() => root);
  }

  reload(): void {
    this.store.loadCatalog();
  }

  /** Dùng cho `canDeactivate`: nháp đã khác ban đầu mà chưa lưu thì hỏi xác nhận. */
  hasUnsavedChanges(): boolean {
    return this.store.savedCode() === null && this.store.draft() !== this.baseline;
  }

  async confirmLeave(): Promise<boolean> {
    if (!this.hasUnsavedChanges()) return true;
    return this.confirm.confirm({ title: 'tradeBot.setupCreate.leave.title', message: 'tradeBot.setupCreate.leave.message', confirmText: 'tradeBot.setupCreate.leave.confirm', variant: 'warning' });
  }
}
