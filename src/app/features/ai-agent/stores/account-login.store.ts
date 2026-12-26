import { Injectable, signal } from '@angular/core';
import type { Signal } from '@angular/core';
import type { DeviceLogin, NewLogin } from '../models/provider-account.model';

export type LoginState =
  | { readonly step: 'FORM' }
  | { readonly step: 'WAITING'; readonly login: DeviceLogin }
  | { readonly step: 'DONE'; readonly accountId: string }
  | { readonly step: 'FAILED'; readonly message: string | null }
  | { readonly step: 'EXPIRED' };

@Injectable()
export class AccountLoginStore {
  readonly state: Signal<LoginState> = signal<LoginState>({ step: 'FORM' });
  start(_input: NewLogin): Promise<void> { throw new Error('not implemented'); }
  cancel(): void { throw new Error('not implemented'); }
}
