import { Component, EventEmitter, Input, Output } from '@angular/core';
import type { NewApiKeyAccount } from '../../../../models/provider-account.model';

@Component({ selector: 'aa-api-key-dialog', standalone: false, template: '<ng-content></ng-content>' })
export class ApiKeyDialogComponent {
  @Input() open = false;
  @Input() saving = false;
  @Output() readonly saved = new EventEmitter<NewApiKeyAccount>();
  @Output() readonly closed = new EventEmitter<void>();
}
