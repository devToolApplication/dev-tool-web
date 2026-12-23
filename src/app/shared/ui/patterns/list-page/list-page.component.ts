import { ChangeDetectionStrategy, Component, contentChildren, input, output, signal } from '@angular/core';
import type { QuickFilter } from '../../layout/quick-filters/quick-filters.component';
import type { FilterPanelField } from '../../layout/filter-panel/filter-panel.component';
import type { PageShellLayout } from '../../layout/page-shell/page-shell.component';
import type { UiBreadcrumbItem } from '../../types/router-link.model';
import { TableCellDirective } from '../table/table-cell.directive';
import type { TableConfig, TablePage, TableSort } from '../table/table-config.model';

type Row = unknown;

/**
 * Khung chung của mọi màn danh sách: tiêu đề, nút hành động, thẻ thống kê, bộ lọc inline và bảng.
 * Màn chỉ truyền dữ liệu, ô tuỳ biến (`ng-template appTableCell`) và các vùng:
 * `[page-actions]`, `[page-summary]`, `[list-empty]` (thay bảng khi `showTable` = false), nội dung còn lại (dialog, drawer).
 */
@Component({
  selector: 'app-list-page',
  standalone: false,
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './list-page.component.html',
  styles: `
    .list-page__toolbar { display: grid; gap: 0.5rem; min-width: 0; }
    .list-page__quick { display: flex; align-items: center; justify-content: space-between; gap: 0.5rem; min-width: 0; }
    .list-page__quick app-quick-filters { flex: 1; }
  `,
})
export class ListPageComponent<T = Row> {
  readonly title = input.required<string>();
  readonly subtitle = input<string | undefined>(undefined);
  readonly breadcrumb = input<UiBreadcrumbItem[] | undefined>(undefined);
  readonly layout = input<PageShellLayout>('wide');

  readonly filters = input<FilterPanelField[]>([]);
  readonly filterValues = input<Record<string, unknown>>({});
  readonly initialFilterValues = input<Record<string, unknown>>({});
  /** Có chip lọc nhanh thì bộ lọc đầy đủ thu sau nút "Bộ lọc". */
  readonly quickFilters = input<readonly QuickFilter[]>([]);
  readonly quickValue = input<string | null>(null);

  readonly config = input.required<TableConfig<T>>();
  readonly rows = input<readonly T[]>([]);
  readonly loading = input(false);
  readonly error = input<string | null>(null);
  readonly page = input<TablePage | null>(null);
  readonly sort = input<TableSort | null>(null);
  readonly activeRowKey = input<string | null>(null);
  readonly clickableRows = input(false);
  /** false: ẩn bảng để hiện vùng `[list-empty]` (ví dụ trạng thái trống có nút tạo mới). */
  readonly showTable = input(true);

  readonly filterChange = output<Record<string, unknown>>();
  readonly filterReset = output<void>();
  readonly rowClick = output<T>();
  readonly pageChange = output<TablePage>();
  readonly sortChange = output<TableSort>();
  readonly retry = output<void>();
  readonly quickPicked = output<string>();

  protected readonly filtersOpen = signal(false);

  /** Ô tuỳ biến khai báo ngay trong `<app-list-page>`; chuyển tiếp cho `app-table` bên trong. */
  protected readonly cells = contentChildren(TableCellDirective);
}
