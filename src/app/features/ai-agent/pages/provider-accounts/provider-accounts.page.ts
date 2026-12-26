import { Component, inject, signal } from '@angular/core';
import { ProviderAccountsStore } from '../../stores/provider-accounts.store';
import { AccountLoginStore } from '../../stores/account-login.store';
import type { ProviderAccount } from '../../models/provider-account.model';

@Component({ selector: 'aa-provider-accounts-page', standalone: false, template: '' })
export class ProviderAccountsPage {
  protected readonly store = inject(ProviderAccountsStore);
  protected readonly loginStore = inject(AccountLoginStore);
  readonly editing = signal<ProviderAccount | null>(null);
  readonly initialLabel = signal('');
  constructor() {}
  onRowAction(_event: { id: string; row: ProviderAccount }): void { throw new Error('not implemented'); }
  onEdit(_account: ProviderAccount): void { throw new Error('not implemented'); }
  onLoginDone(_expectedAccountId: string | null, _createdAccountId: string | null): void { throw new Error('not implemented'); }
  onDelete(_account: ProviderAccount): Promise<void> { throw new Error('not implemented'); }
}
