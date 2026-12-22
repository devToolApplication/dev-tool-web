import { ChangeDetectionStrategy, Component, DestroyRef, OnInit, computed, inject, input, signal } from '@angular/core';
import { Observable, Subscription } from 'rxjs';
import { PermissionService } from '@core/auth/permission.service';
import { extractErrorMessage } from '@core/http/error-message';
import { I18nService } from '@core/i18n/i18n.service';
import type { AppPaginatorState } from '@shared/ui/primitives/paginator/paginator';
import { MemoryApiService, type MemoryEntity, type MemoryFactRow } from '../../api/memory-api.service';

export const ENTITIES_PER_PAGE = 20;
/** Một đối tượng có thể có hàng nghìn dòng, nên chỉ vẽ một phần cho tới khi được yêu cầu. */
export const FACTS_SHOWN = 50;

/** Thông tin AI đã ghi nhớ: xem theo đối tượng, tìm, sửa, xoá. */
@Component({
  selector: 'nt-facts-tab',
  standalone: false,
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './facts-tab.component.html',
})
export class FactsTabComponent implements OnInit {
  private readonly api = inject(MemoryApiService);
  private readonly permissions = inject(PermissionService);
  private readonly i18n = inject(I18nService);
  private request?: Subscription;

  readonly novelId = input.required<string>();

  protected readonly pageSize = ENTITIES_PER_PAGE;
  protected readonly factsShown = FACTS_SHOWN;
  protected readonly expanded = signal<ReadonlySet<string>>(new Set());
  protected readonly canWrite = computed(() => this.permissions.has('NOVEL_TRANSLATE_CONFIG_WRITE'));
  protected readonly entities = signal<readonly MemoryEntity[]>([]);
  protected readonly total = signal(0);
  protected readonly page = signal(0);
  protected readonly typed = signal('');
  private query = '';
  protected readonly loading = signal(true);
  protected readonly loadError = signal<string | null>(null);

  protected readonly editing = signal<string | null>(null);
  protected readonly draft = signal('');
  protected readonly removing = signal<MemoryFactRow | null>(null);
  protected readonly saving = signal(false);
  protected readonly error = signal<string | null>(null);

  constructor() {
    inject(DestroyRef).onDestroy(() => this.request?.unsubscribe());
  }

  ngOnInit(): void {
    this.load();
  }

  /** `silent`: tải lại sau khi sửa, giữ danh sách và vị trí đang xem. */
  protected load(silent = false): void {
    this.request?.unsubscribe();
    this.loading.set(!silent);
    this.loadError.set(null);
    this.request = this.api.list(this.novelId(), this.page(), this.pageSize, this.query).subscribe({
      next: (result) => {
        // Xoá hết trang cuối thì lùi một trang.
        if (result.entities.length === 0 && this.page() > 0) {
          this.page.update((p) => p - 1);
          this.load(silent);
          return;
        }
        this.entities.set(result.entities);
        this.total.set(result.totalElements);
        this.loading.set(false);
      },
      error: (e: unknown) => {
        this.entities.set([]);
        this.loadError.set(extractErrorMessage(e) ?? this.i18n.t('novelTranslate.context.facts.loadFailed'));
        this.loading.set(false);
      },
    });
  }

  protected search(): void {
    this.query = this.typed().trim();
    this.page.set(0);
    this.load();
  }

  protected onPage(state: AppPaginatorState): void {
    this.page.set(state.page);
    this.load();
  }

  protected visible(entity: MemoryEntity): readonly MemoryFactRow[] {
    return this.expanded().has(entity.entityId) ? entity.facts : entity.facts.slice(0, FACTS_SHOWN);
  }

  protected expand(entityId: string): void {
    this.expanded.update((ids) => new Set([...ids, entityId]));
  }

  protected display(value: unknown): string {
    return typeof value === 'string' ? value : JSON.stringify(value);
  }

  protected edit(fact: MemoryFactRow): void {
    this.error.set(null);
    this.draft.set(this.display(fact.value));
    this.editing.set(fact.id);
  }

  protected save(): void {
    const id = this.editing();
    const value = this.draft().trim();
    if (!id || !value || this.saving()) return;
    this.run(this.api.update(this.novelId(), id, value), () => this.editing.set(null));
  }

  protected askRemove(fact: MemoryFactRow): void {
    this.error.set(null);
    this.removing.set(fact);
  }

  protected remove(): void {
    const fact = this.removing();
    if (!fact || this.saving()) return;
    this.run(this.api.remove(this.novelId(), fact.id), () => this.removing.set(null));
  }

  /** Lỗi thì giữ nguyên ô đang gõ. */
  private run(request: Observable<void>, close: () => void): void {
    this.saving.set(true);
    this.error.set(null);
    request.subscribe({
      next: () => {
        this.saving.set(false);
        close();
        this.load(true);
      },
      error: (e: unknown) => {
        this.saving.set(false);
        this.error.set(extractErrorMessage(e) ?? this.i18n.t('novelTranslate.context.saveFailed'));
      },
    });
  }
}
