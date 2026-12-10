import { DestroyRef, Injectable, Injector, inject, signal } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { MenuBadgeService } from '../../../app-shell/navigation/menu-badge.service';
import { ThreadsApiService } from '../api/threads-api.service';

/** Số luồng chờ AI cho badge menu "Thảo luận". Trang Thảo luận cập nhật trực tiếp qua `set`. */
@Injectable({ providedIn: 'root' })
export class AwaitingThreadsService {
  private readonly injector = inject(Injector);
  private readonly destroyRef = inject(DestroyRef);
  private readonly state = signal<number | null>(null);
  readonly count = this.state.asReadonly();

  constructor() {
    inject(MenuBadgeService).register('tradeBot.awaitingThreads', this.state);
  }

  set(n: number | null): void {
    this.state.set(n);
  }

  /** Tải lại số đếm (size 1 để nhẹ). Lỗi thì giữ số cũ: badge không quan trọng bằng màn hình. */
  refresh(): void {
    this.injector.get(ThreadsApiService).searchThreads({ status: 'AWAITING_AI', size: 1 }).pipe(takeUntilDestroyed(this.destroyRef)).subscribe({
      next: (p) => this.state.set(p.counts?.AWAITING_AI ?? p.totalElements),
      error: () => undefined,
    });
  }
}
