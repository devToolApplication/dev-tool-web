import type { Meta, StoryObj } from '@storybook/angular-vite';
import type { TableConfig } from './table-config.model';
import { TableComponent } from './table.component';

interface DemoRow {
  code: string;
  cagr: number;
  dd: number;
}

const rows: DemoRow[] = [
  { code: 'BRK_RETEST_V3', cagr: 18.2, dd: 12.4 },
  { code: 'MR_RSI_V1', cagr: -3.1, dd: 31 },
  { code: 'TREND_EMA_V2', cagr: 9.8, dd: 15.6 },
];

const config: TableConfig<DemoRow> = {
  rowKey: (r) => r.code,
  mobileLayout: 'cards',
  columns: [
    { key: 'code', header: 'Setup', type: 'custom', customTemplateKey: 'code', sortable: true, width: '2fr', mobilePriority: 1 },
    { key: 'cagr', header: 'CAGR %', type: 'number', value: (r) => r.cagr, align: 'end', mono: true, tone: (r) => (r.cagr < 0 ? 'danger' : 'success'), mobilePriority: 2 },
    { key: 'dd', header: 'MaxDD %', type: 'number', value: (r) => r.dd, align: 'end', mono: true, hideBelow: 'md' },
  ],
};

const meta: Meta<TableComponent<DemoRow>> = {
  title: 'Shared/UI/Patterns/Table',
  component: TableComponent<DemoRow>,
  args: { config, rows, clickableRows: true, activeRowKey: 'MR_RSI_V1' },
  render: (args) => ({
    props: args,
    template: `<app-table [config]="config" [rows]="rows" [loading]="loading" [error]="error" [clickableRows]="clickableRows" [activeRowKey]="activeRowKey" [selectedKeys]="selectedKeys">
      <ng-template appTableCell="code" let-row><a href="#" class="app-text-primary">{{ row.code }}</a></ng-template>
    </app-table>`,
  }),
};

export default meta;
type Story = StoryObj<TableComponent<DemoRow>>;

export const WithData: Story = {};
export const Empty: Story = { args: { rows: [] } };
export const Loading: Story = { args: { loading: true } };
export const ErrorState: Story = { args: { error: 'Không tải được danh sách' } };
export const WithRowActions: Story = {
  args: {
    config: {
      ...config,
      rowActions: [
        { id: 'edit', icon: 'pi pi-pencil', label: 'Edit', testId: (row: DemoRow) => `edit-${row.code}` },
        { id: 'delete', icon: 'pi pi-trash', label: 'Delete', danger: true },
      ],
    },
  },
};
/** Chọn nhiều dòng, có ô chọn cả trang ở đầu bảng (bố cục điện thoại chỉ có ô từng dòng). */
export const SelectionWithHeader: Story = {
  args: { config: { ...config, selection: { header: true } }, selectedKeys: ['MR_RSI_V1'], clickableRows: false },
};
