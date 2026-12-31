import { Component, EventEmitter, Input, Output, OnChanges, SimpleChanges } from '@angular/core';
import type { AccountChanges, ProviderAccount } from '../../../../models/provider-account.model';
import { formatDateTime } from '@shared/utils/date-time';

@Component({ selector: 'aa-account-drawer', standalone: false, templateUrl: './account-drawer.component.html', styleUrl: './account-drawer.component.css' })
export class AccountDrawerComponent implements OnChanges {
  @Input() account: ProviderAccount | null = null;
  @Input() saving = false;
  @Output() readonly saved = new EventEmitter<AccountChanges>();
  @Output() readonly reloginRequested = new EventEmitter<void>();
  @Output() readonly deleteRequested = new EventEmitter<void>();
  @Output() readonly closed = new EventEmitter<void>();
  label = '';
  enabled = false;
  maxConcurrent = 3;
  protected readonly dateTime = formatDateTime;
  ngOnChanges(changes: SimpleChanges): void {
    if (!changes['account']) return; // đổi `saving` không được xoá nội dung đang sửa
    this.label = this.account?.label ?? ''; this.enabled = this.account?.status === 'ACTIVE'; this.maxConcurrent = this.account?.maxConcurrent ?? 3;
  }
  windowLabel(minutes: number | null): string { return (minutes ?? 0) > 1440 ? 'aiAgent.table.weekly' : 'aiAgent.table.fiveHour'; }
  save(): void {
    if (!this.account) return;
    const label = this.label.trim();
    if (!label || !Number.isInteger(this.maxConcurrent) || this.maxConcurrent < 1 || this.maxConcurrent > 100) return;
    const changes: AccountChanges = {
      ...(label !== this.account.label ? { label } : {}),
      ...(this.enabled !== (this.account.status === 'ACTIVE') ? { enabled: this.enabled } : {}),
      ...(this.maxConcurrent !== this.account.maxConcurrent ? { maxConcurrent: this.maxConcurrent } : {}),
    };
    if (Object.keys(changes).length) this.saved.emit(changes);
  }
}
