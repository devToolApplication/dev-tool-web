import { ChangeDetectionStrategy, Component, computed, inject, signal } from '@angular/core';
import { PermissionService } from '@core/auth/permission.service';
import { I18nService } from '@core/i18n/i18n.service';
import { ConfirmDialogService } from '@shared/ui/overlay/confirm-dialog/confirm-dialog.service';
import type { TtsProfile } from '../../models/tts-profile.model';
import { TtsProfilesStore } from '../../stores/tts-profiles.store';
import { buildTtsProfilesTableConfig } from './tts-profiles.vm';

@Component({
  selector: 'tm-tts-profiles-page',
  standalone: false,
  changeDetection: ChangeDetectionStrategy.OnPush,
  providers: [TtsProfilesStore],
  templateUrl: './tts-profiles.page.html',
  styleUrl: './tts-profiles.page.css',
})
export class TtsProfilesPage {
  protected readonly store = inject(TtsProfilesStore);
  private readonly i18n = inject(I18nService);
  private readonly confirm = inject(ConfirmDialogService);

  protected readonly canWrite = inject(PermissionService).has('TOOL_MACHINE_WRITE');
  /** `undefined`: form đóng; `null`: thêm mới; có giá trị: sửa. */
  protected readonly editing = signal<TtsProfile | null | undefined>(undefined);
  protected readonly config = computed(() => {
    this.i18n.language();
    return buildTtsProfilesTableConfig(this.canWrite);
  });

  constructor() {
    this.store.load();
  }

  protected openAdd(): void {
    this.editing.set(null);
  }

  protected openEdit(row: TtsProfile): void {
    this.editing.set(row);
  }

  protected onSaved(): void {
    this.editing.set(undefined);
    this.store.load();
  }

  protected async onDelete(row: TtsProfile): Promise<void> {
    const ok = await this.confirm.confirm({
      title: 'toolMcrs.ttsProfiles.deleteConfirm.title',
      message: this.i18n.t('toolMcrs.ttsProfiles.deleteConfirm.message').replace('{name}', row.name),
      confirmText: 'toolMcrs.ttsProfiles.delete',
      variant: 'danger',
    });
    if (ok) await this.store.remove(row.llmType);
  }

  protected onRowAction(event: { id: string; row: TtsProfile }): void {
    if (event.id === 'edit' && this.canWrite) this.openEdit(event.row);
    if (event.id === 'delete' && this.canWrite) void this.onDelete(event.row);
  }
}
