import { Injectable, inject } from '@angular/core';
import { SecretApiService } from '../api/secret-api.service';
import type { Secret } from '../models/secret.model';
import { PagedListStore } from './paged-list.store';
import type { PageCriteria } from './paged-list.store';

@Injectable()
export class SecretsStore extends PagedListStore<Secret, PageCriteria> {
  private readonly api = inject(SecretApiService);
  protected readonly loadFailedKey = 'file.secrets.loadFailed';

  protected search(criteria: PageCriteria) {
    return this.api.search(criteria);
  }

  remove(id: string): Promise<boolean> {
    return this.write(this.api.remove(id), 'file.secrets.deleted', 'file.secrets.deleteFailed');
  }
}
