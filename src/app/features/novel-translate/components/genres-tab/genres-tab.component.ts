import { ChangeDetectionStrategy, Component, OnInit, computed, inject, input, signal } from '@angular/core';
import { Observable, forkJoin } from 'rxjs';
import { PermissionService } from '@core/auth/permission.service';
import { extractErrorMessage } from '@core/http/error-message';
import { I18nService } from '@core/i18n/i18n.service';
import { GenreApiService, type Genre } from '../../api/genre-api.service';

/** Thể loại của truyện và danh sách thể loại dùng chung. */
@Component({
  selector: 'nt-genres-tab',
  standalone: false,
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './genres-tab.component.html',
})
export class GenresTabComponent implements OnInit {
  private readonly api = inject(GenreApiService);
  private readonly permissions = inject(PermissionService);
  private readonly i18n = inject(I18nService);

  readonly novelId = input.required<string>();
  readonly manageInDialog = input(false);

  protected readonly canWrite = computed(() => this.permissions.has('NOVEL_TRANSLATE_CONFIG_WRITE'));
  protected readonly catalog = signal<readonly Genre[]>([]);
  private readonly saved = signal<readonly string[]>([]);
  protected readonly selected = signal<string[]>([]);
  protected readonly options = computed(() => this.catalog().map((g) => ({ label: g.name, value: g.id })));
  protected readonly chosen = computed(() => this.catalog().filter((g) => this.saved().includes(g.id)));
  protected readonly changed = computed(
    () => [...this.selected()].sort().join() !== [...this.saved()].sort().join(),
  );
  protected readonly name = signal('');
  protected readonly removing = signal<Genre | null>(null);
  protected readonly catalogOpen = signal(false);
  protected readonly loading = signal(true);
  protected readonly loadError = signal<string | null>(null);
  protected readonly saving = signal(false);
  protected readonly error = signal<string | null>(null);

  ngOnInit(): void {
    this.load();
  }

  protected load(): void {
    this.loadError.set(null);
    forkJoin([this.api.list(), this.api.ofNovel(this.novelId())]).subscribe({
      next: ([catalog, ids]) => {
        // Giữ lựa chọn chưa lưu: áp lại phần người dùng đã đổi lên danh sách vừa tải.
        const before = this.saved();
        const picked = this.selected();
        const added = picked.filter((id) => !before.includes(id));
        const dropped = before.filter((id) => !picked.includes(id));
        const known = new Set(catalog.map((g) => g.id));
        this.catalog.set(catalog);
        this.saved.set(ids);
        this.selected.set([...new Set([...ids, ...added])].filter((id) => !dropped.includes(id) && known.has(id)));
        this.loading.set(false);
      },
      error: (e: unknown) => {
        this.loadError.set(extractErrorMessage(e) ?? this.i18n.t('novelTranslate.context.genres.loadFailed'));
        this.loading.set(false);
      },
    });
  }

  protected onSelect(ids: (string | number)[] | null): void {
    this.selected.set((ids ?? []).map(String));
  }

  protected assign(): void {
    this.run(this.api.assign(this.novelId(), this.selected(), this.saved()));
  }

  protected create(): void {
    const name = this.name().trim();
    if (!name) return;
    this.run(this.api.create(name), () => this.name.set(''));
  }

  protected askRemove(genre: Genre): void {
    this.error.set(null);
    this.removing.set(genre);
  }

  protected remove(): void {
    const genre = this.removing();
    if (!genre) return;
    this.run(this.api.remove(genre.id), () => this.removing.set(null));
  }

  private run(request: Observable<void>, done?: () => void): void {
    if (this.saving()) return;
    this.saving.set(true);
    this.error.set(null);
    request.subscribe({
      next: () => {
        this.saving.set(false);
        done?.();
        this.load();
      },
      error: (e: unknown) => {
        this.saving.set(false);
        this.error.set(extractErrorMessage(e) ?? this.i18n.t('novelTranslate.context.saveFailed'));
      },
    });
  }
}
