import { ChangeDetectionStrategy, Component, computed, inject } from '@angular/core';
import { PermissionService } from '@core/auth/permission.service';
import { I18nService } from '@core/i18n/i18n.service';
import { ConfirmDialogService } from '@shared/ui/overlay/confirm-dialog/confirm-dialog.service';
import type { Machine, MachineStatus } from '../../models/machine.model';
import { MachinesStore } from '../../stores/machines.store';
import { TOOL_MCRS_ROUTES } from '../../tool-mcrs.constants';
import { buildMachinesTableConfig, machineName, usd } from './machines.vm';

const STATUS_VARIANT = {
  RUNNING: 'success',
  STARTING: 'warning',
  STOPPED: 'muted',
  UNKNOWN: 'muted',
} as const;

@Component({
  selector: 'tm-machines-page',
  standalone: false,
  changeDetection: ChangeDetectionStrategy.OnPush,
  providers: [MachinesStore],
  templateUrl: './machines.page.html',
  styleUrl: './machines.page.css',
})
export class MachinesPage {
  protected readonly store = inject(MachinesStore);
  private readonly i18n = inject(I18nService);
  private readonly confirm = inject(ConfirmDialogService);

  protected readonly canWrite = inject(PermissionService).has('TOOL_MACHINE_WRITE');
  protected readonly config = computed(() => {
    this.i18n.language();
    return buildMachinesTableConfig(this.canWrite);
  });
  protected readonly total = computed(() => usd(this.store.hourlyTotal()));
  protected readonly breadcrumb = [
    { label: 'toolMcrs.nav.module', routerLink: TOOL_MCRS_ROUTES.root },
    { label: 'toolMcrs.nav.machines' },
  ];

  constructor() {
    this.store.load();
  }

  protected variant(status: MachineStatus) {
    return STATUS_VARIANT[status];
  }

  protected canStop(row: Machine): boolean {
    return row.status !== 'STOPPED';
  }

  protected async onStop(row: Machine): Promise<void> {
    if (await this.ask(row, 'stop')) await this.store.stop(row.id);
  }

  protected async onDestroy(row: Machine): Promise<void> {
    if (await this.ask(row, 'destroy')) await this.store.destroy(row.id);
  }

  private ask(row: Machine, action: 'stop' | 'destroy'): Promise<boolean> {
    const base = `toolMcrs.machines.${action}Confirm`;
    return this.confirm.confirm({
      title: `${base}.title`,
      message: this.i18n.t(`${base}.message`).replace('{name}', machineName(row)),
      confirmText: `toolMcrs.machines.${action}`,
      variant: action === 'destroy' ? 'danger' : 'warning',
    });
  }
}
