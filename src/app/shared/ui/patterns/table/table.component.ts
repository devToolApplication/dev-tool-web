import { BreakpointObserver } from '@angular/cdk/layout';
import {
  ChangeDetectionStrategy,
  Component,
  TemplateRef,
  computed,
  contentChildren,
  input,
  linkedSignal,
  output,
} from '@angular/core';
import { toSignal } from '@angular/core/rxjs-interop';
import { inject } from '@angular/core';
import { map } from 'rxjs';
import type { AppPaginatorState } from '../../primitives/paginator/paginator';
import { TableCellDirective } from './table-cell.directive';
import type {
  TableBreakpoint,
  TableColumn,
  TableConfig,
  TablePage,
  TableRowAction,
  TableSort,
} from './table-config.model';

const QUERIES = ['(min-width: 768px)', '(min-width: 1024px)', '(min-width: 1280px)'] as const;

type Row = unknown;

@Component({
  selector: 'app-table',
  standalone: false,
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './table.component.html',
  styleUrl: './table.component.css',
})
export class TableComponent<T = Row> {
  private readonly breakpoints = inject(BreakpointObserver);

  readonly config = input.required<TableConfig<T>>();
  readonly rows = input<readonly T[]>([]);
  readonly loading = input(false);
  readonly error = input<string | null>(null);
  readonly page = input<TablePage | null>(null);
  readonly sort = input<TableSort | null>(null);
  readonly activeRowKey = input<string | null>(null);
  readonly selectedKeys = input<readonly string[]>([]);
  readonly clickableRows = input(false);
  /** Ô tuỳ biến do khung bọc ngoài (`app-list-page`) chuyển vào, dùng thêm cho ô khai báo trực tiếp. */
  readonly extraCells = input<readonly TableCellDirective[]>([]);

  readonly rowClick = output<T>();
  readonly rowAction = output<{ id: string; row: T }>();
  readonly pageChange = output<TablePage>();
  readonly sortChange = output<TableSort>();
  readonly selectionChange = output<string[]>();
  readonly retry = output<void>();

  private readonly cells = contentChildren(TableCellDirective);

  /** Mốc rộng đang đạt: 0 (<768), 1 (md), 2 (lg), 3 (xl). */
  readonly level = toSignal(
    this.breakpoints.observe([...QUERIES]).pipe(
      map((state) => {
        let level = 0;
        QUERIES.forEach((q, i) => {
          if (state.breakpoints[q]) {
            level = i + 1;
          }
        });
        return level;
      }),
    ),
    { initialValue: 3 },
  );

  readonly isMobile = computed(() => this.level() === 0);
  readonly cardMode = computed(() => this.isMobile() && this.config().mobileLayout === 'cards');
  readonly currentSort = linkedSignal<TableSort | null>(() => this.sort());
  readonly hasSelection = computed(() => !!this.config().selection);

  readonly visibleColumns = computed<readonly TableColumn<T>[]>(() => {
    const columns = this.config().columns;
    if (this.cardMode()) {
      return columns
        .filter((c) => c.mobilePriority !== undefined)
        .slice()
        .sort((a, b) => (a.mobilePriority ?? 9) - (b.mobilePriority ?? 9));
    }
    const level = this.level();
    return columns.filter((c) => {
      if (!c.hideBelow) {
        return true;
      }
      const need: Record<TableBreakpoint, number> = { md: 1, lg: 2, xl: 3 };
      return level >= need[c.hideBelow];
    });
  });

  protected readonly hasAside = computed(() => this.visibleColumns().some((c) => c.cardAside));
  readonly gridTemplate = computed(() => {
    const parts = this.visibleColumns().map((c) => c.width ?? 'minmax(0, 1fr)');
    const actions = this.config().rowActions ?? [];
    if (actions.length > 0) {
      // Tối thiểu 6rem để tiêu đề "Thao tác" không tràn khi chỉ có một nút.
      parts.push(`max(6rem, calc(${actions.length} * 2.75rem))`);
    }
    return (this.hasSelection() && !this.cardMode() ? ['2.5rem', ...parts] : parts).join(' ');
  });

  readonly rowActions = computed(() => this.config().rowActions ?? []);

  actionIcon(action: TableRowAction<T>, row: T): string {
    return typeof action.icon === 'function' ? action.icon(row) : action.icon;
  }

  actionLabel(action: TableRowAction<T>, row: T): string {
    return typeof action.label === 'function' ? action.label(row) : action.label;
  }

  isActionVisible(action: TableRowAction<T>, row: T): boolean {
    return action.visible?.(row) ?? true;
  }

  isActionDisabled(action: TableRowAction<T>, row: T): boolean {
    return action.disabled?.(row) ?? false;
  }

  isActionLoading(action: TableRowAction<T>, row: T): boolean {
    return action.loading?.(row) ?? false;
  }

  actionTestId(action: TableRowAction<T>, row: T): string | null {
    return action.testId?.(row) ?? null;
  }

  emitRowAction(action: TableRowAction<T>, row: T): void {
    if (this.isActionDisabled(action, row) || this.isActionLoading(action, row)) {
      return;
    }
    this.rowAction.emit({ id: action.id, row });
  }

  readonly selectionFull = computed(() => {
    const max = this.config().selection?.max;
    return max !== undefined && this.selectedKeys().length >= max;
  });

  readonly pagePosition = computed(() => {
    const p = this.page();
    return p ? { first: p.page * p.size, rows: p.size, total: p.totalElements } : null;
  });

  keyOf(row: T): string {
    return this.config().rowKey(row);
  }

  textOf(column: TableColumn<T>, row: T): string {
    const value = column.value?.(row);
    return value === null || value === undefined ? '—' : String(value);
  }

  templateFor(column: TableColumn<T>): TemplateRef<{ $implicit: unknown }> | null {
    const key = column.customTemplateKey ?? column.key;
    return [...this.cells(), ...this.extraCells()].find((c) => c.key() === key)?.template ?? null;
  }

  ariaSort(column: TableColumn<T>): 'ascending' | 'descending' | 'none' | null {
    if (!column.sortable) {
      return null;
    }
    const s = this.currentSort();
    if (s?.key !== column.key) {
      return 'none';
    }
    return s.direction === 'asc' ? 'ascending' : 'descending';
  }

  toggleSort(column: TableColumn<T>): void {
    if (!column.sortable) {
      return;
    }
    const s = this.currentSort();
    const direction: 'asc' | 'desc' = s?.key === column.key && s.direction === 'desc' ? 'asc' : 'desc';
    const next: TableSort = { key: column.key, direction };
    this.currentSort.set(next);
    this.sortChange.emit(next);
  }

  onRowClick(event: Event, row: T): void {
    if (!this.clickableRows()) {
      return;
    }
    const target = event.target;
    if (target instanceof Element && target.closest('a, button, input, [role=switch], .tbl__cell--actions')) {
      return;
    }
    this.rowClick.emit(row);
  }

  onRowKeydown(event: KeyboardEvent, row: T): void {
    if (!this.clickableRows() || event.target !== event.currentTarget) {
      return;
    }
    if (event.key === 'Enter' || event.key === ' ') {
      event.preventDefault();
      this.rowClick.emit(row);
    }
  }

  isSelected(row: T): boolean {
    return this.selectedKeys().includes(this.keyOf(row));
  }

  isSelectDisabled(row: T): boolean {
    return this.selectionFull() && !this.isSelected(row);
  }

  toggleSelect(row: T): void {
    const key = this.keyOf(row);
    const current = this.selectedKeys();
    if (current.includes(key)) {
      this.selectionChange.emit(current.filter((k) => k !== key));
    } else if (!this.selectionFull()) {
      this.selectionChange.emit([...current, key]);
    }
  }

  readonly allSelected = computed(() => this.rows().length > 0 && this.rows().every((row) => this.isSelected(row)));
  readonly someSelected = computed(() => !this.allSelected() && this.rows().some((row) => this.isSelected(row)));

  /** Chỉ đổi các dòng đang hiện; khoá đã chọn ở trang khác giữ nguyên. */
  toggleAll(): void {
    const shown = this.rows().map((row) => this.keyOf(row));
    const current = this.selectedKeys();
    if (this.allSelected()) {
      this.selectionChange.emit(current.filter((key) => !shown.includes(key)));
      return;
    }
    const added = shown.filter((key) => !current.includes(key));
    const room = this.config().selection?.max;
    this.selectionChange.emit([...current, ...(room === undefined ? added : added.slice(0, Math.max(0, room - current.length)))]);
  }

  onPaginator(state: AppPaginatorState): void {
    const p = this.page();
    this.pageChange.emit({ page: state.page, size: state.rows, totalElements: p?.totalElements ?? 0 });
  }
}
