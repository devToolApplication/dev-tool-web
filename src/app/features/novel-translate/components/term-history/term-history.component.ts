import { ChangeDetectionStrategy, Component, DestroyRef, computed, inject, input, output, signal } from '@angular/core';
import { takeUntilDestroyed, toObservable } from '@angular/core/rxjs-interop';
import { catchError, map, of, startWith, switchMap } from 'rxjs';
import { extractErrorMessage } from '@core/http/error-message';
import { I18nService } from '@core/i18n/i18n.service';
import { GlossaryApiService } from '../../api/glossary-api.service';
import type { GlossaryChangeRow, GlossaryEntryRow } from '../../models/glossary-entry.model';
import { toHistoryItem } from './term-history.vm';

interface Loaded {
  readonly rows: readonly GlossaryChangeRow[];
  readonly loading: boolean;
  readonly error: string | null;
}

const EMPTY: Loaded = { rows: [], loading: false, error: null };

/** Ngăn bên phải: một thuật ngữ đã đổi gì, khi nào, ai đổi, vì sao. */
@Component({
  selector: 'nt-term-history',
  standalone: false,
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './term-history.component.html',
  styleUrl: './term-history.component.css',
})
export class TermHistoryComponent {
  private readonly api = inject(GlossaryApiService);
  private readonly i18n = inject(I18nService);

  readonly novelId = input.required<string>();
  /** null: ngăn đóng. */
  readonly entry = input<GlossaryEntryRow | null>(null);

  readonly closed = output<void>();

  protected readonly state = signal<Loaded>(EMPTY);
  protected readonly items = computed(() => this.state().rows.map((row) => toHistoryItem(row, (key) => this.i18n.t(key))));

  constructor() {
    const destroyRef = inject(DestroyRef);
    toObservable(this.entry)
      .pipe(
        switchMap((entry) => {
          if (!entry) return of(EMPTY);
          return this.api.history(this.novelId(), entry.id).pipe(
            map((rows): Loaded => ({ rows, loading: false, error: null })),
            catchError((e: unknown) =>
              of<Loaded>({ rows: [], loading: false, error: extractErrorMessage(e) ?? this.i18n.t('novelTranslate.history.loadFailed') }),
            ),
            startWith<Loaded>({ rows: [], loading: true, error: null }),
          );
        }),
        takeUntilDestroyed(destroyRef),
      )
      .subscribe((state) => this.state.set(state));
  }
}
