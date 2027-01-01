import { Injectable, computed, signal } from '@angular/core';
import type { TokenUsageQuery, TokenUsageReport } from '../models/token-usage.model';

@Injectable()
export class TokenUsageStore {
  private readonly reportState = signal<TokenUsageReport | null>(null);
  private readonly loadingState = signal(false);
  private readonly errorState = signal<string | null>(null);
  private readonly queryState = signal<TokenUsageQuery>({ from: '', to: '' });
  readonly report = computed(() => this.reportState());
  readonly loading = computed(() => this.loadingState());
  readonly error = computed(() => this.errorState());
  readonly query = computed(() => this.queryState());

  load(): void {
    throw new Error('not implemented');
  }

  setRange(_preset: '7d' | '30d' | { from: string; to: string }): void {
    throw new Error('not implemented');
  }

  setProvider(_value: string | undefined): void {
    throw new Error('not implemented');
  }

  setModel(_value: string | undefined): void {
    throw new Error('not implemented');
  }
}
