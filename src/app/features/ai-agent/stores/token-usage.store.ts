import { DestroyRef, Injectable, computed, inject, signal } from '@angular/core';
import type { Subscription } from 'rxjs';
import { extractErrorMessage } from '@core/http/error-message';
import { TokenUsageApiService } from '../api/token-usage-api.service';
import type { TokenUsageQuery, TokenUsageReport } from '../models/token-usage.model';

const vietnamOffsetMs = 7 * 60 * 60 * 1000;
const dayMs = 24 * 60 * 60 * 1000;

function vietnamDate(date: Date): string {
  return new Date(date.getTime() + vietnamOffsetMs).toISOString().slice(0, 10);
}

function rangeForPreset(preset: '7d' | '30d', now = new Date()): Pick<TokenUsageQuery, 'from' | 'to'> {
  const to = vietnamDate(now);
  const days = preset === '7d' ? 7 : 30;
  const from = new Date(`${to}T00:00:00.000Z`);
  from.setUTCDate(from.getUTCDate() - days + 1);

  return { from: from.toISOString().slice(0, 10), to };
}

function validDate(value: string): boolean {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) return false;
  const timestamp = Date.parse(`${value}T00:00:00.000Z`);
  return Number.isFinite(timestamp) && new Date(timestamp).toISOString().slice(0, 10) === value;
}

function validRange(from: string, to: string): boolean {
  if (!validDate(from) || !validDate(to)) return false;
  const days = (Date.parse(`${to}T00:00:00.000Z`) - Date.parse(`${from}T00:00:00.000Z`)) / dayMs + 1;
  return days >= 1 && days <= 90;
}

function errorMessage(error: unknown): string | null {
  const message = extractErrorMessage(error);
  if (message !== null) return message;
  if (typeof error !== 'object' || error === null || !('error' in error)) return null;

  const body = error.error;
  if (typeof body !== 'object' || body === null || !('errorMessage' in body)) return null;
  return typeof body.errorMessage === 'string' ? body.errorMessage : null;
}

@Injectable()
export class TokenUsageStore {
  private readonly api = inject(TokenUsageApiService);
  private readonly destroyRef = inject(DestroyRef);
  private readonly reportState = signal<TokenUsageReport | null>(null);
  private readonly loadingState = signal(false);
  private readonly errorState = signal<string | null>(null);
  private readonly queryState = signal<TokenUsageQuery>(rangeForPreset('7d'));
  private activeRequest?: Subscription;
  readonly report = computed(() => this.reportState());
  readonly loading = computed(() => this.loadingState());
  readonly error = computed(() => this.errorState());
  readonly query = computed(() => this.queryState());

  constructor() {
    this.destroyRef.onDestroy(() => this.activeRequest?.unsubscribe());
  }

  load(): void {
    this.activeRequest?.unsubscribe();
    this.loadingState.set(true);
    this.errorState.set(null);
    this.activeRequest = this.api.report(this.queryState()).subscribe({
      next: (report) => this.reportState.set(report),
      error: (error: unknown) => {
        this.errorState.set(errorMessage(error) ?? 'aiAgent.tokenUsage.loadError');
        this.loadingState.set(false);
      },
      complete: () => this.loadingState.set(false),
    });
  }

  setRange(preset: '7d' | '30d' | { from: string; to: string }): void {
    const range = typeof preset === 'string' ? rangeForPreset(preset) : preset;
    if (!validRange(range.from, range.to)) {
      this.activeRequest?.unsubscribe();
      this.loadingState.set(false);
      this.errorState.set('aiAgent.tokenUsage.invalidRange');
      return;
    }

    this.queryState.update((query) => ({ ...query, ...range }));
    this.load();
  }

  setProvider(value: string | undefined): void {
    this.queryState.update(({ from, to, model }) => ({
      from,
      to,
      ...(value ? { provider: value } : {}),
      ...(model ? { model } : {}),
    }));
    this.load();
  }

  setModel(value: string | undefined): void {
    this.queryState.update(({ from, to, provider }) => ({
      from,
      to,
      ...(provider ? { provider } : {}),
      ...(value ? { model: value } : {}),
    }));
    this.load();
  }
}
