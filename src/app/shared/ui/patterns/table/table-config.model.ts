export type TableTone = 'danger' | 'success' | 'warning' | 'muted';
export type TableBreakpoint = 'md' | 'lg' | 'xl';

export interface TableColumn<T> {
  /** id cột, cũng là khoá sort gửi BE */
  readonly key: string;
  /** key i18n */
  readonly header: string;
  readonly type: 'text' | 'number' | 'custom';
  readonly value?: (row: T) => string | number | null;
  readonly customTemplateKey?: string;
  readonly align?: 'start' | 'end';
  /** giá trị grid, ví dụ '1.9fr' */
  readonly width?: string;
  readonly mono?: boolean;
  readonly sortable?: boolean;
  readonly hideBelow?: TableBreakpoint;
  /** hiện trong thẻ mobile (1 = trên cùng) */
  readonly mobilePriority?: 1 | 2 | 3;
  /** thẻ mobile: đặt cột này bên phải, có nhãn là tiêu đề cột */
  readonly cardAside?: boolean;
  readonly tone?: (row: T) => TableTone | null;
  /** key i18n */
  readonly headerTooltip?: string;
}

export interface TableRowAction<T> {
  readonly id: string;
  readonly icon: string | ((row: T) => string);
  readonly label: string | ((row: T) => string);
  readonly danger?: boolean;
  readonly visible?: (row: T) => boolean;
  readonly disabled?: (row: T) => boolean;
  readonly loading?: (row: T) => boolean;
  readonly testId?: (row: T) => string;
}

export interface TableConfig<T> {
  readonly columns: readonly TableColumn<T>[];
  readonly rowKey: (row: T) => string;
  readonly rowAriaLabel?: (row: T) => string;
  readonly rowActions?: readonly TableRowAction<T>[];
  readonly rowClass?: (row: T) => 'is-highlight' | 'is-danger' | 'is-warning' | 'is-new' | null;
  /** `header`: thêm ô ở đầu cột để chọn hoặc bỏ mọi dòng đang hiện. */
  readonly selection?: { readonly max?: number; readonly header?: boolean };
  readonly mobileLayout?: 'scroll' | 'cards';
  readonly emptyTitle?: string;
  readonly emptyDescription?: string;
}

export interface TableSort {
  readonly key: string;
  readonly direction: 'asc' | 'desc';
}

export interface TablePage {
  readonly page: number;
  readonly size: number;
  readonly totalElements: number;
}
