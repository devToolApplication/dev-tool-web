import { Injectable, inject } from '@angular/core';
import { StorageApiService } from '../api/storage-api.service';
import type { Storage } from '../models/storage.model';
import { PagedListStore } from './paged-list.store';
import type { PageCriteria } from './paged-list.store';

@Injectable()
export class StoragesStore extends PagedListStore<Storage, PageCriteria> {
  private readonly api = inject(StorageApiService);
  protected readonly loadFailedKey = 'file.storages.loadFailed';

  protected search(criteria: PageCriteria) {
    return this.api.search(criteria);
  }

  remove(id: string): Promise<boolean> {
    return this.write(this.api.remove(id), 'file.storages.deleted', 'file.storages.deleteFailed');
  }
}
