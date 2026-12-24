import { Injectable, inject } from '@angular/core';
import { FileApiService } from '../api/file-api.service';
import type { FileSearchCriteria, StoredFile } from '../models/file.model';
import { PagedListStore } from './paged-list.store';

@Injectable()
export class FilesStore extends PagedListStore<StoredFile, FileSearchCriteria> {
  private readonly api = inject(FileApiService);
  protected readonly loadFailedKey = 'file.files.loadFailed';

  protected search(criteria: FileSearchCriteria) {
    return this.api.search(criteria);
  }

  remove(id: string): Promise<boolean> {
    return this.write(this.api.remove(id), 'file.files.deleted', 'file.files.deleteFailed');
  }
}
