import { Injectable, signal } from '@angular/core';
import type { Signal } from '@angular/core';
import type { AccountChanges, NewApiKeyAccount, ProviderAccount } from '../models/provider-account.model';

@Injectable()
export class ProviderAccountsStore {
  readonly accounts: Signal<readonly ProviderAccount[]> = signal<readonly ProviderAccount[]>([]);
  readonly loading: Signal<boolean> = signal(false);
  readonly error: Signal<string | null> = signal(null);
  readonly busyId: Signal<string | null> = signal(null);
  load(): void { throw new Error('not implemented'); }
  createApiKey(_input: NewApiKeyAccount): Promise<boolean> { throw new Error('not implemented'); }
  update(_id: string, _changes: AccountChanges): Promise<boolean> { throw new Error('not implemented'); }
  remove(_id: string): Promise<boolean> { throw new Error('not implemented'); }
}
