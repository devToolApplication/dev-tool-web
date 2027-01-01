import { BreakpointObserver } from '@angular/cdk/layout';
import { TestBed } from '@angular/core/testing';
import { SharedModule } from '@shared/shared.module';
import { provideSharedTesting } from '@shared/testing/shared-test.providers';
import { BehaviorSubject } from 'rxjs';
import { beforeEach, describe, expect, it } from 'vitest';
import type { TableConfig, TableSort } from './table-config.model';
import { TableComponent } from './table.component';

interface Row {
  id: string;
  name: string;
  score: number;
}

const rows: Row[] = [
  { id: 'a', name: 'Alpha', score: 1.5 },
  { id: 'b', name: 'Beta', score: -0.3 },
];

const config: TableConfig<Row> = {
  rowKey: (r) => r.id,
  columns: [
    {
      key: 'name',
      header: 'Tên',
      type: 'text',
      value: (r) => r.name,
      sortable: true,
      mobilePriority: 1,
    },
    {
      key: 'score',
      header: 'Điểm',
      type: 'number',
      value: (r) => r.score,
      mono: true,
      align: 'end',
      mobilePriority: 2,
    },
    { key: 'extra', header: 'Thêm', type: 'text', value: () => 'x' },
  ],
};

const bp$ = new BehaviorSubject({ matches: true, breakpoints: {} as Record<string, boolean> });

function wide(): void {
  bp$.next({
    matches: true,
    breakpoints: {
      '(min-width: 768px)': true,
      '(min-width: 1024px)': true,
      '(min-width: 1280px)': true,
    },
  });
}

function narrow(): void {
  bp$.next({ matches: false, breakpoints: {} });
}

function create(inputs: Record<string, unknown> = {}) {
  const f = TestBed.createComponent(TableComponent<Row>);
  f.componentRef.setInput('config', config);
  f.componentRef.setInput('rows', rows);
  for (const [k, v] of Object.entries(inputs)) f.componentRef.setInput(k, v);
  f.detectChanges();
  return f;
}

beforeEach(async () => {
  wide();
  await TestBed.configureTestingModule({
    imports: [SharedModule],
    providers: [
      ...provideSharedTesting(),
      { provide: BreakpointObserver, useValue: { observe: () => bp$ } },
    ],
  }).compileComponents();
});

describe('TableComponent', () => {
  const actionConfig: TableConfig<Row> & {
    rowActions: NonNullable<TableConfig<Row>['rowActions']>;
  } = {
    ...config,
    rowActions: [
      { id: 'edit', icon: 'pi pi-pencil', label: 'Edit', testId: (row: Row) => `edit-${row.id}` },
      {
        id: 'delete',
        icon: 'pi pi-trash',
        label: 'Delete',
        danger: true,
        visible: (row: Row) => row.id === 'a',
        disabled: (row: Row) => row.id === 'b',
      },
    ],
  };

  it('bấm nút phát rowAction {id, row} và không phát rowClick', () => {
    const f = create({ config: actionConfig, clickableRows: true });
    const rowClicks: Row[] = [];
    const actions: Array<{ id: string; row: Row }> = [];
    f.componentInstance.rowClick.subscribe((row) => rowClicks.push(row));
    f.componentInstance.rowAction.subscribe((action) => actions.push(action));
    (f.nativeElement.querySelector('[data-testid="edit-a"] button') as HTMLButtonElement).click();
    expect(actions).toEqual([{ id: 'edit', row: rows[0] }]);
    expect(rowClicks).toEqual([]);
  });

  it('bấm vào ô chứa nút ngoài nút không phát rowClick', () => {
    const f = create({ config: actionConfig, clickableRows: true });
    const clicked: Row[] = [];
    f.componentInstance.rowClick.subscribe((row) => clicked.push(row));
    (f.nativeElement.querySelector('.tbl__cell--actions') as HTMLElement).click();
    expect(clicked).toEqual([]);
  });

  it('disabled(row) true thì nút disabled và không phát rowAction', () => {
    const fixture = create({ config: actionConfig });
    const actions: Array<{ id: string; row: Row }> = [];
    fixture.componentInstance.rowAction.subscribe((action) => actions.push(action));
    const disabledConfig: TableConfig<Row> = {
      ...actionConfig,
      rowActions: actionConfig.rowActions.map((action) => ({
        ...action,
        disabled: (row: Row) => row.id === 'b',
      })),
    };
    fixture.componentRef.setInput('config', disabledConfig);
    fixture.detectChanges();
    const disabledButton = fixture.nativeElement.querySelector(
      '[data-testid="edit-b"] button',
    ) as HTMLButtonElement;
    expect(disabledButton.disabled).toBe(true);
    disabledButton.click();
    expect(actions).toEqual([]);
  });

  it('loading(row) true thì nút disabled và không phát rowAction', () => {
    const fixture = create({
      config: {
        ...actionConfig,
        rowActions: actionConfig.rowActions.map((action) => ({
          ...action,
          loading: (row: Row) => row.id === 'a',
        })),
      },
    });
    const actions: Array<{ id: string; row: Row }> = [];
    fixture.componentInstance.rowAction.subscribe((action) => actions.push(action));
    const loadingButton = fixture.nativeElement.querySelector(
      '[data-testid="edit-a"] button',
    ) as HTMLButtonElement;
    expect(loadingButton.disabled).toBe(true);
    loadingButton.click();
    expect(actions).toEqual([]);
  });

  it('visible(row) false thì không có nút đó', () => {
    const fixture = create({ config: actionConfig });
    expect(fixture.nativeElement.querySelector('[data-testid="delete-b"]')).toBeNull();
  });

  it('chế độ thẻ mobile vẫn hiện nút', () => {
    const f = create({ config: { ...actionConfig, mobileLayout: 'cards' }, clickableRows: true });
    narrow();
    f.detectChanges();
    expect(f.nativeElement.querySelector('.tbl--cards [data-testid="edit-a"]')).not.toBeNull();
  });

  it('không khai báo rowActions thì không có cột Thao tác', () => {
    const f = create();
    expect(f.nativeElement.querySelector('.tbl__head .tbl__cell--actions')).toBeNull();
  });

  it('render dòng và giá trị; cột mono có lớp num', () => {
    const f = create();
    const el = f.nativeElement as HTMLElement;
    expect(el.querySelectorAll('.tbl__body [role=row]').length).toBe(2);
    expect(el.querySelector('.tbl__body [role=row]')?.textContent).toContain('Alpha');
    expect(el.querySelector('.tbl__body .num')).not.toBeNull();
  });

  it('bấm dòng phát rowClick; bấm <a> bên trong thì không', () => {
    const f = create({ clickableRows: true });
    const clicked: Row[] = [];
    f.componentInstance.rowClick.subscribe((r) => clicked.push(r));
    const row = f.nativeElement.querySelector('.tbl__body [role=row]') as HTMLElement;
    row.click();
    expect(clicked.map((r) => r.id)).toEqual(['a']);
    const a = document.createElement('a');
    row.appendChild(a);
    a.click();
    expect(clicked.length).toBe(1);
  });

  it('Enter trên dòng có focus phát rowClick', () => {
    const f = create({ clickableRows: true });
    const clicked: Row[] = [];
    f.componentInstance.rowClick.subscribe((r) => clicked.push(r));
    const row = f.nativeElement.querySelector('.tbl__body [role=row]') as HTMLElement;
    row.dispatchEvent(new KeyboardEvent('keydown', { key: 'Enter', bubbles: true }));
    expect(clicked.length).toBe(1);
  });

  it('rowClass → lớp trên dòng; activeRowKey → aria-current', () => {
    const f = create({
      config: { ...config, rowClass: (r: Row) => (r.id === 'a' ? 'is-danger' : null) },
      activeRowKey: 'b',
    });
    const [a, b] = Array.from(
      f.nativeElement.querySelectorAll('.tbl__body [role=row]'),
    ) as HTMLElement[];
    expect(a.classList.contains('is-danger')).toBe(true);
    expect(b.getAttribute('aria-current')).toBe('true');
    expect(a.hasAttribute('aria-current')).toBe(false);
  });

  it('selection.max = 2: đã chọn 2 → checkbox dòng chưa chọn bị disabled', () => {
    const three = [...rows, { id: 'c', name: 'Gamma', score: 0 }];
    const f = create({
      config: { ...config, selection: { max: 2 } },
      rows: three,
      selectedKeys: ['a', 'b'],
    });
    const boxes = Array.from(
      f.nativeElement.querySelectorAll('input[type=checkbox]'),
    ) as HTMLInputElement[];
    expect(boxes.map((b) => b.disabled)).toEqual([false, false, true]);
  });

  it('loading → skeleton, không có dòng', () => {
    const f = create({ loading: true });
    expect(f.nativeElement.querySelector('app-skeleton-table')).not.toBeNull();
    expect(f.nativeElement.querySelector('[role=row]')).toBeNull();
  });

  it('error → app-error-state; thử lại phát retry', () => {
    const f = create({ error: 'Lỗi X' });
    let retried = 0;
    f.componentInstance.retry.subscribe(() => retried++);
    expect(f.nativeElement.textContent).toContain('Lỗi X');
    f.nativeElement.querySelector('app-error-state button')?.click();
    expect(retried).toBe(1);
  });

  it('rows = [] → empty state', () => {
    const f = create({ rows: [] });
    expect(f.nativeElement.querySelector('app-empty-state')).not.toBeNull();
  });

  it('bấm tiêu đề cột sortable: desc rồi asc', () => {
    const f = create();
    const sorts: TableSort[] = [];
    f.componentInstance.sortChange.subscribe((s) => sorts.push(s));
    const btn = () => f.nativeElement.querySelector('.tbl__sort') as HTMLButtonElement;
    btn().click();
    f.detectChanges();
    btn().click();
    expect(sorts).toEqual([
      { key: 'name', direction: 'desc' },
      { key: 'name', direction: 'asc' },
    ]);
  });

  it('mobile + cards: không có columnheader, mỗi dòng chỉ chứa cột mobilePriority', () => {
    narrow();
    const f = create({ config: { ...config, mobileLayout: 'cards' } });
    expect(f.nativeElement.querySelector('[role=columnheader]')).toBeNull();
    const cells = f.nativeElement.querySelectorAll('.tbl__body [role=row]:first-child [role=cell]');
    expect(cells.length).toBe(2);
  });

  it('mobile + cards: mỗi ô dữ liệu giữ nhãn cột để hiển thị trong thẻ', () => {
    narrow();
    const f = create({ config: { ...config, mobileLayout: 'cards' } });
    const cells = f.nativeElement.querySelectorAll(
      '.tbl__row:first-child [data-label]',
    ) as NodeListOf<Element>;
    const labels = Array.from(cells, (cell) => cell.getAttribute('data-label'));

    expect(labels).toEqual(['Tên', 'Điểm']);
  });

  it('mobile + cards: cột cardAside nằm bên phải kèm nhãn tiêu đề', () => {
    narrow();
    const columns = config.columns.map((c, i) =>
      i === 0
        ? { ...c, mobilePriority: 1 as const }
        : { ...c, mobilePriority: 2 as const, cardAside: true },
    );
    const el = create({ config: { ...config, columns, mobileLayout: 'cards' } })
      .nativeElement as HTMLElement;
    expect(el.querySelector('.tbl__row--aside')).not.toBeNull();
    const aside = el.querySelector('.tbl__cell--aside');
    expect(aside?.getAttribute('data-label')).toBeTruthy();
  });

  it('hideBelow ẩn cột ở màn hẹp', () => {
    bp$.next({ matches: true, breakpoints: { '(min-width: 768px)': true } });
    const f = create({
      config: {
        ...config,
        columns: config.columns.map((c) =>
          c.key === 'extra' ? { ...c, hideBelow: 'xl' as const } : c,
        ),
      },
    });
    expect(f.nativeElement.querySelectorAll('[role=columnheader]').length).toBe(2);
  });

  it('phân trang: page 0-based, đổi trang phát pageChange', () => {
    const f = create({ page: { page: 0, size: 10, totalElements: 35 } });
    const pages: number[] = [];
    f.componentInstance.pageChange.subscribe((p) => pages.push(p.page));
    f.componentInstance.onPaginator({ first: 10, rows: 10, page: 1, pageCount: 4 });
    expect(pages).toEqual([1]);
  });

  const selectable: TableConfig<Row> = {
    ...config,
    selection: { header: true },
    mobileLayout: 'cards',
  };
  const boxes = (f: ReturnType<typeof create>) =>
    Array.from(
      (f.nativeElement as HTMLElement).querySelectorAll<HTMLInputElement>('input[type=checkbox]'),
    );

  it('selects and clears the rows on screen, keeping other keys', () => {
    const f = create({ config: selectable, selectedKeys: ['other'] });
    const emitted: string[][] = [];
    f.componentInstance.selectionChange.subscribe((keys) => emitted.push(keys));
    boxes(f)[0]!.click();
    expect(emitted.at(-1)).toEqual(['other', 'a', 'b']);
    f.componentRef.setInput('selectedKeys', ['other', 'a', 'b']);
    f.detectChanges();
    expect(boxes(f)[0]!.checked).toBe(true);
    boxes(f)[0]!.click();
    expect(emitted.at(-1)).toEqual(['other']);
  });

  it('has no header checkbox unless asked', () => {
    const f = create({ config: { ...config, selection: {} } });
    expect(boxes(f)).toHaveLength(2);
  });

  it('shows row checkboxes in card mode', () => {
    narrow();
    const f = create({ config: selectable });
    expect(boxes(f)).toHaveLength(2);
  });
});
