import { Component, EventEmitter, Input, Output } from '@angular/core';
import type { ApiKeyProvider, NewApiKeyAccount } from '../../../../models/provider-account.model';

@Component({ selector: 'aa-api-key-dialog', standalone: false, templateUrl: './api-key-dialog.component.html', styleUrl: './api-key-dialog.component.css' })
export class ApiKeyDialogComponent {
  @Input() open = false;
  @Input() saving = false;
  @Output() readonly saved = new EventEmitter<NewApiKeyAccount>();
  @Output() readonly closed = new EventEmitter<void>();
  label = '';
  apiKey = '';
  maxConcurrent = 3;
  provider: ApiKeyProvider = 'CODEX';

  save(): void {
    const label = this.label.trim();
    const key = this.apiKey;
    if (!label || !key || !Number.isInteger(this.maxConcurrent) || this.maxConcurrent < 1 || this.maxConcurrent > 100) return;
    this.saved.emit({ provider: this.provider, label, apiKey: key, maxConcurrent: this.maxConcurrent });
    this.clear();
  }
  close(): void {
    this.clear();
    this.label = '';
    this.maxConcurrent = 3;
    this.provider = 'CODEX';
    this.closed.emit();
  }
  private clear(): void { this.apiKey = ''; }
}
