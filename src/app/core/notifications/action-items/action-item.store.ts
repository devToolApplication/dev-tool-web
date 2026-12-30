import { HttpClient, HttpContext } from '@angular/common/http';
import { DestroyRef, Injectable, computed, inject, signal } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { NavigationEnd, Router } from '@angular/router';
import { filter, finalize, throttleTime } from 'rxjs';

import { PermissionService } from '../../auth/permission.service';
import { SKIP_UNAUTHORIZED_LOGOUT } from '../../http/auth-context';
import type { BaseResponse } from '../../http/base-response.model';
import { extractErrorMessage } from '../../http/error-message';
import { unwrapData } from '../../http/error-message';
import { ResourceRefreshService } from '../resource-refresh.service';
import type { ActionItem } from './action-item.model';
import { environment } from '../../../../enviroment/environment';

interface NovelDto {
  readonly id?: unknown;
  readonly title?: unknown;
  readonly chapterCount?: unknown;
  readonly statusCounts?: unknown;
}

const base = `${environment.apiUrl.novelTranslateUrl}/novels`;
const EVENT_RELOAD_GAP_MS = 30_000;
const numberOf = (value: unknown): number =>
  typeof value === 'number' && Number.isFinite(value) ? value : 0;
const objectOf = (value: unknown): Record<string, unknown> =>
  typeof value === 'object' && value !== null && !Array.isArray(value)
    ? (value as Record<string, unknown>)
    : {};

@Injectable({ providedIn: 'root' })
export class ActionItemStore {
  private readonly http = inject(HttpClient);
  private readonly permissions = inject(PermissionService);
  private readonly refreshes = inject(ResourceRefreshService);
  private readonly router = inject(Router);
  private readonly destroyRef = inject(DestroyRef);
  readonly available = computed(() => this.permissions.has('NOVEL_TRANSLATE_READ'));
  private readonly itemsState = signal<readonly ActionItem[]>([]);
  private readonly titlesState = signal<ReadonlyMap<string, string>>(new Map());
  private readonly loadingState = signal(false);
  private readonly errorState = signal<string | null>(null);
  private inFlight = false;
  private reloadAgain = false;
  private started = false;
  private lastUrl = '';

  readonly items = this.itemsState.asReadonly();
  readonly count = computed(() => this.itemsState().length);
  readonly novelTitles = this.titlesState.asReadonly();
  readonly isLoading = this.loadingState.asReadonly();
  readonly error = this.errorState.asReadonly();
  start(): void {
    if (this.started) return;
    this.started = true;
    if (!this.available()) return;

    this.lastUrl = this.router.url;
    this.router.events
      .pipe(filter((event): event is NavigationEnd => event instanceof NavigationEnd), takeUntilDestroyed(this.destroyRef))
      .subscribe((event) => {
        const previous = this.lastUrl;
        this.lastUrl = event.urlAfterRedirects;
        if (previous.startsWith('/novel-translate/novels/')) this.reload();
      });
    this.refreshes
      .watch('translation.pipeline')
      .pipe(
        throttleTime(EVENT_RELOAD_GAP_MS, undefined, { leading: true, trailing: true }),
        takeUntilDestroyed(this.destroyRef),
      )
      .subscribe(() => this.reload());
    this.reload();
  }

  reload(): void {
    if (!this.available()) return;
    // API danh sách truyện có thể rất chậm: huỷ rồi gọi lại thì không bao giờ xong, server vẫn chạy.
    if (this.inFlight) {
      this.reloadAgain = true;
      return;
    }
    this.inFlight = true;
    this.loadingState.set(true);
    this.errorState.set(null);
    this.http
      .get<BaseResponse<unknown>>(base, {
        context: new HttpContext().set(SKIP_UNAUTHORIZED_LOGOUT, true),
      })
      .pipe(
        finalize(() => {
          this.inFlight = false;
          if (this.reloadAgain) {
            this.reloadAgain = false;
            this.reload();
          }
        }),
        takeUntilDestroyed(this.destroyRef),
      )
      .subscribe({
        next: (response) => {
          const rawNovels = unwrapData(response);
          const novels = Array.isArray(rawNovels) ? rawNovels : [];
          const titles = new Map<string, string>();
          const items: ActionItem[] = [];
          for (const raw of novels) {
            const dto = objectOf(raw) as NovelDto;
            const id = typeof dto.id === 'string' ? dto.id : '';
            if (!id) continue;
            const title = typeof dto.title === 'string' ? dto.title : '';
            titles.set(id, title);
            const counts = objectOf(dto.statusCounts);
            const review = numberOf(counts['NEEDS_REVIEW']);
            if (review <= 0) continue;
            items.push({
              id,
              title,
              review,
              done: numberOf(counts['QA_PASSED']) + numberOf(counts['APPROVED']),
              total: numberOf(dto.chapterCount),
              link: `/novel-translate/novels/${encodeURIComponent(id)}?status=NEEDS_REVIEW`,
            });
          }
          items.sort((left, right) => right.review - left.review);
          this.titlesState.set(titles);
          this.itemsState.set(items);
          this.loadingState.set(false);
        },
        error: (error: unknown) => {
          this.loadingState.set(false);
          this.errorState.set(extractErrorMessage(error) ?? 'notification.todo.failed');
        },
      });
  }
}
