import { Injectable, computed, inject, signal } from '@angular/core';
import { Subscription } from 'rxjs';
import { extractErrorMessage } from '@core/http/error-message';
import { ProposalApiService } from '../api/proposal-api.service';
import type { ProposalRow } from '../models/proposal.model';

/** Đề xuất của một truyện; trang và tab dùng chung để số trên tab luôn khớp. */
@Injectable()
export class ProposalStore {
  private readonly api = inject(ProposalApiService);
  private novelId = '';
  private requests: Subscription | null = null;
  private handledRequest: Subscription | null = null;

  readonly pending = signal<readonly ProposalRow[]>([]);
  readonly handled = signal<readonly ProposalRow[]>([]);
  readonly loading = signal(false);
  readonly error = signal<string | null>(null);
  readonly pendingCount = computed(() => this.pending().length);

  load(novelId: string): void {
    this.novelId = novelId;
    this.requests?.unsubscribe();
    this.loading.set(true);
    this.requests = this.api.list(novelId, 'PENDING').subscribe({
      next: (rows) => {
        this.pending.set(rows);
        this.loading.set(false);
        this.error.set(null);
      },
      error: (e: unknown) => this.failed(e),
    });
  }

  loadHandled(): void {
    this.handledRequest?.unsubscribe();
    this.handledRequest = this.api.list(this.novelId, 'HANDLED').subscribe({
      next: (rows) => this.handled.set(rows),
      error: (e: unknown) => this.failed(e),
    });
  }

  private failed(error: unknown): void {
    this.loading.set(false);
    this.error.set(extractErrorMessage(error) ?? 'novelTranslate.proposals.loadFailed');
  }
}
