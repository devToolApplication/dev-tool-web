import { Component, NgModule } from '@angular/core';
import { ComponentFixture, TestBed } from '@angular/core/testing';

import { SharedModule } from '@shared/shared.module';
import { ListPageComponent } from './list-page.component';
import { provideSharedTesting } from '@shared/testing/shared-test.providers';
import type { TableConfig } from '../table/table-config.model';

interface Row {
  id: string;
  name: string;
}

@Component({
  selector: 'app-list-page-test-host',
  standalone: false,
  template: `
    <app-list-page
      title="Accounts"
      [filters]="filters"
      [config]="config"
      [rows]="rows"
      [clickableRows]="true"
      [showTable]="showTable"
      (rowClick)="clicked = $event"
      (filterReset)="resets = resets + 1"
    >
      <button page-actions type="button">Add</button>
      <div page-summary>Summary slot</div>
      <ng-template appTableCell="name" let-row><b class="custom-cell">{{ row.name }}!</b></ng-template>
      <div list-empty class="empty-slot">Nothing yet</div>
      <div class="tail-slot">Dialogs</div>
    </app-list-page>
  `,
})
class ListPageTestHostComponent {
  showTable = true;
  clicked: Row | null = null;
  resets = 0;
  filters = [{ key: 'q', label: 'Search', type: 'text' as const }];
  rows: Row[] = [{ id: '1', name: 'Alpha' }];
  config: TableConfig<Row> = {
    rowKey: (r) => r.id,
    columns: [{ key: 'name', header: 'Name', type: 'custom', customTemplateKey: 'name' }],
  };
}

@NgModule({ declarations: [ListPageTestHostComponent], imports: [SharedModule] })
class ListPageTestHostModule {}

describe('ListPageComponent', () => {
  let fixture: ComponentFixture<ListPageTestHostComponent>;
  let host: ListPageTestHostComponent;
  let el: HTMLElement;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [SharedModule, ListPageTestHostModule],
      providers: provideSharedTesting(),
    }).compileComponents();
    fixture = TestBed.createComponent(ListPageTestHostComponent);
    host = fixture.componentInstance;
    el = fixture.nativeElement as HTMLElement;
    fixture.detectChanges();
  });

  it('xếp các vùng: hành động, thống kê, bộ lọc và bảng', () => {
    expect(el.textContent).toContain('Add');
    expect(el.textContent).toContain('Summary slot');
    expect(el.querySelector('app-filter-panel')).not.toBeNull();
    expect(el.querySelector('app-table')).not.toBeNull();
  });

  it('ô tuỳ biến khai báo trong khung vẫn được bảng vẽ ra', () => {
    expect(el.querySelector('.custom-cell')?.textContent).toBe('Alpha!');
  });

  it('bấm dòng phát rowClick', () => {
    (el.querySelector('.tbl__row--clickable') as HTMLElement).click();
    expect(host.clicked?.id).toBe('1');
  });

  it('rowAction của bảng được chuyển tiếp', () => {
    const listFixture = TestBed.createComponent(ListPageComponent<Row>);
    listFixture.componentRef.setInput('title', 'Accounts');
    listFixture.componentRef.setInput('config', {
      rowKey: (row: Row) => row.id,
      columns: [{ key: 'name', header: 'Name', type: 'text', value: (row: Row) => row.name }],
      rowActions: [{ id: 'edit', icon: 'pi pi-pencil', label: 'Edit' }],
    });
    listFixture.componentRef.setInput('rows', host.rows);
    listFixture.detectChanges();
    let action: { id: string; row: Row } | null = null;
    listFixture.componentInstance.rowAction.subscribe((value) => (action = value));
    (listFixture.nativeElement.querySelector('.tbl__cell--actions button') as HTMLButtonElement).click();
    expect(action).toEqual({ id: 'edit', row: host.rows[0] });
  });

  it('không có bộ lọc thì không dựng thanh lọc', () => {
    fixture = TestBed.createComponent(ListPageTestHostComponent);
    fixture.componentInstance.filters = [];
    fixture.detectChanges();
    const root = fixture.nativeElement as HTMLElement;
    expect(root.querySelector('app-filter-panel')).toBeNull();
    expect(root.querySelector('.page-shell__toolbar app-list-toolbar')).toBeNull();
  });

  it('showTable=false hiện vùng list-empty thay cho bảng, nội dung còn lại vẫn hiện', () => {
    fixture = TestBed.createComponent(ListPageTestHostComponent);
    fixture.componentInstance.showTable = false;
    fixture.detectChanges();
    const root = fixture.nativeElement as HTMLElement;
    expect(root.querySelector('app-table')).toBeNull();
    expect(root.querySelector('.empty-slot')).not.toBeNull();
    expect(root.querySelector('.tail-slot')).not.toBeNull();
  });

  it('có chip lọc nhanh thì bộ lọc đầy đủ ẩn sau nút Bộ lọc, bấm mới hiện', () => {
    const f = TestBed.createComponent(ListPageComponent<Row>);
    f.componentRef.setInput('title', 'T');
    f.componentRef.setInput('config', { rowKey: (r: Row) => r.id, columns: [] });
    f.componentRef.setInput('filters', [{ key: 'q', label: 'Search', type: 'text' }]);
    f.componentRef.setInput('quickFilters', [{ id: 'all', label: 'All' }]);
    f.detectChanges();
    const root = f.nativeElement as HTMLElement;
    expect(root.querySelector('.page-shell__toolbar app-list-toolbar')).not.toBeNull();
    expect(root.querySelector('app-quick-filters')).not.toBeNull();
    expect(root.querySelector('app-filter-panel')).toBeNull();
    (root.querySelector('[data-action="toggle-filters"] button') as HTMLButtonElement).click();
    f.detectChanges();
    expect(root.querySelector('app-filter-panel')).not.toBeNull();
  });
});
