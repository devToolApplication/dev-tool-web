import { ChangeDetectionStrategy, Component, computed, inject, input, output } from '@angular/core';
import { FileApiService } from '../../../api/file-api.service';
import type { StoredFile } from '../../../models/file.model';
import { formatBytes, previewKind } from '../files.vm';

@Component({
  selector: 'fl-file-detail-drawer',
  standalone: false,
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './file-detail-drawer.component.html',
  styleUrl: './file-detail-drawer.component.css',
})
export class FileDetailDrawerComponent {
  private readonly api = inject(FileApiService);

  readonly file = input<StoredFile | null>(null);
  readonly storageName = input<string | null>(null);
  readonly createdLabel = input('—');
  readonly canDelete = input(false);
  readonly copyLink = output<StoredFile>();
  readonly download = output<StoredFile>();
  readonly remove = output<StoredFile>();
  readonly closed = output<void>();

  protected readonly view = computed(() => {
    const file = this.file();
    if (!file) {
      return null;
    }
    return {
      file,
      url: this.api.publicUrl(file.id),
      preview: previewKind(file.mimeType),
      size: formatBytes(file.size),
    };
  });
}
