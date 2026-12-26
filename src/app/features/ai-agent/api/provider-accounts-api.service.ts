import { Injectable } from '@angular/core';
import type { Observable } from 'rxjs';
import type { AccountChanges, DeviceLogin, NewApiKeyAccount, NewLogin, ProviderAccount } from '../models/provider-account.model';

@Injectable({ providedIn: 'root' })
export class ProviderAccountsApiService {
  list(): Observable<readonly ProviderAccount[]> {
    throw new Error('not implemented');
  }
  createApiKey(_input: NewApiKeyAccount): Observable<ProviderAccount> {
    throw new Error('not implemented');
  }
  update(_id: string, _changes: AccountChanges): Observable<ProviderAccount> {
    throw new Error('not implemented');
  }
  remove(_id: string): Observable<void> {
    throw new Error('not implemented');
  }
  startLogin(_input: NewLogin): Observable<DeviceLogin> {
    throw new Error('not implemented');
  }
  getLogin(_loginId: string): Observable<DeviceLogin> {
    throw new Error('not implemented');
  }
  cancelLogin(_loginId: string): Observable<void> {
    throw new Error('not implemented');
  }
}
