import { Component, EventEmitter, Input, Output } from '@angular/core';
import type { AccountChanges, ProviderAccount } from '../../../../models/provider-account.model';

@Component({ selector: 'aa-account-drawer', standalone: false, template: '<ng-content></ng-content>' })
export class AccountDrawerComponent {
  @Input() account: ProviderAccount | null = null;
  @Input() saving = false;
  @Output() readonly saved = new EventEmitter<AccountChanges>();
  @Output() readonly reloginRequested = new EventEmitter<void>();
  @Output() readonly deleteRequested = new EventEmitter<void>();
  @Output() readonly closed = new EventEmitter<void>();
}
