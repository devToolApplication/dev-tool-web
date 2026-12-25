import { ChangeDetectionStrategy, Component, computed, inject, signal } from '@angular/core';
import { PermissionService } from '@core/auth/permission.service';
import { formatDateTime } from '@shared/utils/date-time';
import type { Note } from '../../../models/thread/thread.model';
import { SetupDetailStore } from '../../../stores/setup-detail.store';
import { TRADE_BOT_ROUTES } from '../../../trade-bot.constants';

/** Tab Ghi chú: danh sách kết luận, sửa tại chỗ khi là người viết hoặc có quyền ghi. */
@Component({
  selector: 'tb-setup-notes-tab',
  standalone: false,
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './notes-tab.component.html',
  styleUrl: './notes-tab.component.css',
})
export class SetupNotesTabComponent {
  protected readonly store = inject(SetupDetailStore);
  private readonly permissions = inject(PermissionService);

  protected readonly routes = TRADE_BOT_ROUTES;
  protected readonly dateTime = formatDateTime;
  protected readonly canWrite = computed(() => this.permissions.has('TRADE_BOT_CONFIG_WRITE'));
  protected readonly editNoteId = signal<string | null>(null);
  protected readonly editNoteText = signal('');

  protected canEditNote(n: Pick<Note, 'mine'>): boolean {
    return n.mine || this.canWrite();
  }

  protected startEditNote(id: string, text: string): void {
    this.editNoteId.set(id);
    this.editNoteText.set(text);
  }

  protected saveNote(): void {
    const id = this.editNoteId();
    const text = this.editNoteText().trim();
    if (id && text) this.store.updateNote(id, text);
    this.editNoteId.set(null);
  }
}
