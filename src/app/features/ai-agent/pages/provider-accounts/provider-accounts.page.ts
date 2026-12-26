import { Component, DestroyRef, computed, effect, inject, signal, untracked } from '@angular/core';
import { ConfirmDialogService } from '@shared/ui/overlay/confirm-dialog/confirm-dialog.service';
import { ToastService } from '@core/notifications/toast.service';
import { I18nService } from '@core/i18n/i18n.service';
import type { AccountChanges, NewApiKeyAccount, NewLogin, ProviderAccount } from '../../models/provider-account.model';
import { AccountLoginStore } from '../../stores/account-login.store';
import { ProviderAccountsStore } from '../../stores/provider-accounts.store';
import type { AccountFilter } from './provider-accounts.vm';
import { ACCOUNT_STATE_LABEL, buildAccountsTableConfig, codexSummary, filterAccounts, longWindow, quickFilters, shortWindow } from './provider-accounts.vm';
import { ACCOUNT_STATE_VARIANT, accountState } from '../../models/account-state';
import { formatDateTime, formatRelativeTime } from '@shared/utils/date-time';

@Component({ selector: 'aa-provider-accounts-page', standalone: false, templateUrl: './provider-accounts.page.html', styleUrl: './provider-accounts.page.css' })
export class ProviderAccountsPage {
  protected readonly store = inject(ProviderAccountsStore);
  protected readonly loginStore = inject(AccountLoginStore);
  private readonly confirm = inject(ConfirmDialogService);
  private readonly toast = inject(ToastService);
  private readonly i18n = inject(I18nService);
  private readonly destroyRef = inject(DestroyRef);
  readonly editing = signal<ProviderAccount | null>(null);
  readonly initialLabel = signal('');
  readonly loginOpen = signal(false);
  readonly apiKeyOpen = signal(false);
  readonly selectedFilter = signal<AccountFilter>('ALL');
  private expectedAccountId: string | null = null;
  // "Đang chờ reset" được tính lại khi dữ liệu đổi (tải lại, đổi bộ lọc), không chạy đồng hồ riêng.
  readonly rows = computed(() => filterAccounts(this.store.accounts(), this.selectedFilter(), new Date()));
  readonly filters = computed(() => quickFilters(this.store.accounts(), new Date()));
  readonly config = computed(() => buildAccountsTableConfig(new Date(), this.store.busyId()));
  readonly statItems = computed(() => {
    const summary = codexSummary(this.store.accounts(), new Date());
    return [
      { label: 'aiAgent.summary.codexReady', value: `${summary.ready}/${summary.total}`, tone: 'success' as const },
      { label: 'aiAgent.summary.claude', value: this.i18n.t('aiAgent.summary.viaRouter') },
      { label: 'aiAgent.summary.agy', value: this.i18n.t('aiAgent.summary.unsupported') },
    ];
  });

  constructor() {
    this.store.load();
    effect(() => {
      const state = this.loginStore.state();
      if (state.step === 'DONE' && this.loginOpen()) untracked(() => this.onLoginDone(this.expectedAccountId, state.accountId));
    });
    this.destroyRef.onDestroy(() => this.loginStore.cancel());
  }

  onRowAction(event: { id: string; row: ProviderAccount }): void {
    if (event.id === 'edit') this.onEdit(event.row);
    if (event.id === 'relogin') {
      this.expectedAccountId = event.row.id;
      this.initialLabel.set(event.row.label);
      this.loginOpen.set(true);
    }
  }
  onEdit(account: ProviderAccount): void { this.editing.set(account); }
  async onLoginStarted(input: NewLogin): Promise<void> { await this.loginStore.start(input); }
  onLoginClosed(): void {
    const state = this.loginStore.state();
    if (state.step === 'DONE') this.onLoginDone(this.expectedAccountId, state.accountId);
    this.loginStore.cancel();
    this.loginOpen.set(false);
    this.expectedAccountId = null;
  }
  onLoginDone(expected: string | null, created: string | null): void {
    if (expected && created && expected !== created) this.toast.info('aiAgent.login.otherAccount');
    this.loginStore.cancel();
    this.loginOpen.set(false);
    this.expectedAccountId = null;
    this.store.load();
  }
  async onApiKeySaved(input: NewApiKeyAccount): Promise<void> { if (await this.store.createApiKey(input)) this.apiKeyOpen.set(false); }
  async onAccountSaved(changes: AccountChanges): Promise<void> {
    const account = this.editing();
    if (account && await this.store.update(account.id, changes)) this.editing.set(null);
  }
  async onDelete(account: ProviderAccount): Promise<void> {
    const message = this.i18n.t('aiAgent.delete.message').replace('{label}', account.label);
    if (!await this.confirm.confirm({ title: 'aiAgent.delete.title', message, variant: 'danger' })) return;
    if (await this.store.remove(account.id) && this.editing()?.id === account.id) this.editing.set(null);
  }
  deleteEditing(): void { const account = this.editing(); if (account) void this.onDelete(account); }
  onQuickPicked(value: string): void { this.selectedFilter.set(value as AccountFilter); }
  stateOf(account: ProviderAccount) { return accountState(account, new Date()); }
  stateLabel(account: ProviderAccount): string { return ACCOUNT_STATE_LABEL[this.stateOf(account)]; }
  stateVariant(account: ProviderAccount) { return ACCOUNT_STATE_VARIANT[this.stateOf(account)]; }
  relativeTime(value: string | null): string { return formatRelativeTime(value, new Date(), this.i18n.language()); }
  shortWindow = shortWindow;
  longWindow = longWindow;
  coolingTime(value: string | null): string { return value ? (formatDateTime(value).split(' ')[1] ?? '') : ''; }
  closeDrawer(): void { this.editing.set(null); }
  reloginFromDrawer(): void {
    const account = this.editing();
    if (!account) return;
    this.expectedAccountId = account.id;
    this.initialLabel.set(account.label);
    this.editing.set(null);
    this.loginOpen.set(true);
  }
}
