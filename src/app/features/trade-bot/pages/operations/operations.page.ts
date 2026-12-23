import { ChangeDetectionStrategy, Component, OnInit, computed, inject } from '@angular/core';
import { PermissionService } from '@core/auth/permission.service';
import { ConfirmDialogService } from '@shared/ui/overlay/confirm-dialog/confirm-dialog.service';
import { OperationsStore } from '../../stores/operations.store';
import { I18nService } from '@core/i18n/i18n.service';
import { clockText } from './operations.vm';

/** Vận hành: băng tổng + 5 khối, làm mới theo sự kiện; Huỷ run/Dừng job cần quyền vận hành. */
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
  private readonly i18n = inject(I18nService);
  protected readonly updated = computed(() => {
    this.i18n.language();
    const at = this.store.overview()?.updatedAt ?? null;
    return at === null ? 'tradeBot.operations.subtitle' : `${this.i18n.t('tradeBot.operations.updatedAt')} ${clockText(at)}`;
  });

  ngOnInit(): void {
    this.store.start();
  }

  protected async cancelRun(runId: string): Promise<void> {
    const ok = await this.confirm.confirm({ title: 'tradeBot.operations.queue.cancelTitle', message: 'tradeBot.operations.queue.cancelMessage', confirmText: 'tradeBot.operations.queue.cancel', variant: 'danger' });
    if (ok) this.store.cancelRun(runId);
  }
}
