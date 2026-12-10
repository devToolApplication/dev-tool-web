import { ChangeDetectionStrategy, Component, OnInit, computed, inject } from '@angular/core';
import { PermissionService } from '@core/auth/permission.service';
import { ConfirmDialogService } from '@shared/ui/overlay/confirm-dialog/confirm-dialog.service';
import { OperationsStore } from '../../stores/operations.store';
import { TRADE_BOT_ROUTES } from '../../trade-bot.constants';

/** Vận hành: băng tổng + 5 khối, tự làm mới mỗi 10 giây; Huỷ run/Dừng job cần quyền vận hành. */
@Component({
  selector: 'tb-operations-page',
  standalone: false,
  changeDetection: ChangeDetectionStrategy.OnPush,
  providers: [OperationsStore],
  templateUrl: './operations.page.html',
  styleUrl: './operations.page.css',
})
export class OperationsPage implements OnInit {
  protected readonly store = inject(OperationsStore);
  private readonly permissions = inject(PermissionService);
  private readonly confirm = inject(ConfirmDialogService);
  protected readonly canOperate = computed(() => this.permissions.has('TRADE_BOT_RUNTIME_OPERATE'));
  protected readonly breadcrumb = [{ label: 'tradeBot.nav.setups', routerLink: TRADE_BOT_ROUTES.setups }, { label: 'tradeBot.nav.operations' }];

  ngOnInit(): void {
    this.store.start();
  }

  protected async cancelRun(runId: string): Promise<void> {
    const ok = await this.confirm.confirm({ title: 'tradeBot.operations.queue.cancelTitle', message: 'tradeBot.operations.queue.cancelMessage', confirmText: 'tradeBot.operations.queue.cancel', variant: 'danger' });
    if (ok) this.store.cancelRun(runId);
  }
}
