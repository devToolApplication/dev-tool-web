import { Component, EventEmitter, Input, Output } from '@angular/core';
import type { LoginState } from '../../../../stores/account-login.store';
import type { NewLogin } from '../../../../models/provider-account.model';

@Component({ selector: 'aa-login-dialog', standalone: false, template: '<ng-content></ng-content>' })
export class LoginDialogComponent {
  @Input() open = false;
  @Input() state: LoginState = { step: 'FORM' };
  @Input() initialLabel = '';
  @Output() readonly started = new EventEmitter<NewLogin>();
  @Output() readonly closed = new EventEmitter<void>();
}
