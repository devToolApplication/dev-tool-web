import { Injectable, inject } from '@angular/core';
import { PermissionService } from '@core/auth/permission.service';
import { I18nService } from '@core/i18n/i18n.service';
import type { CommandItem } from '@shared/ui/patterns/command-palette/command-palette.models';
import { Observable, catchError, combineLatest, debounceTime, defer, map, of, switchMap } from 'rxjs';
import { allNavItems } from './config/app-modules.config';

export type CommandProvider = (query: string) => Observable<CommandItem[]>;

export const COMMAND_SEARCH_DEBOUNCE_MS = 150;

@Injectable({ providedIn: 'root' })
export class CommandSearchService {
  private readonly permissions = inject(PermissionService);
  private readonly i18n = inject(I18nService);
  private readonly providers = new Map<string, CommandProvider>();

  constructor() {
    this.registerProvider('nav', (q) => of(this.searchNav(q)));
  }

  registerProvider(id: string, provider: CommandProvider): void {
    this.providers.set(id, provider);
  }

  /** Gộp kết quả mọi provider; debounce 150 ms; truy vấn mới huỷ truy vấn cũ. */
  search(query$: Observable<string>): Observable<CommandItem[]> {
    return query$.pipe(
      debounceTime(COMMAND_SEARCH_DEBOUNCE_MS),
      switchMap((query) => this.run(query.trim())),
    );
  }

  run(query: string): Observable<CommandItem[]> {
    const streams = [...this.providers.values()].map((provider) =>
      defer(() => provider(query)).pipe(catchError(() => of<CommandItem[]>([]))),
    );
    return streams.length ? combineLatest(streams).pipe(map((lists) => lists.flat())) : of([]);
  }

  private searchNav(query: string): CommandItem[] {
    const needle = query.toLowerCase();
    const group = this.i18n.t('shared.commandPalette.groupScreens');
    return allNavItems()
      .filter((item) => item.enabled !== false && item.permissions.every((p) => this.permissions.has(p)))
      .map((item) => ({ id: item.id, label: this.i18n.t(item.label), group, route: item.route }))
      .filter((item) => !needle || item.label.toLowerCase().includes(needle));
  }
}
