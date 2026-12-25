import type { TableConfig } from '@shared/ui/patterns/table/table-config.model';
import type { Machine } from '../../models/machine.model';

export const machineName = (row: Machine): string =>
  row.label ? `${row.label} (#${row.id})` : `#${row.id}`;

export const gpuText = (row: Machine): string =>
  row.gpuName ? `${row.gpuCount}× ${row.gpuName}` : '—';

export const usd = (value: number): string => `$${value.toFixed(3)}`;

export function buildMachinesTableConfig(withActions: boolean, busyId: number | null = null): TableConfig<Machine> {
  return {
    rowKey: (row) => String(row.id),
    mobileLayout: 'cards',
    emptyTitle: 'toolMcrs.machines.empty',
    emptyDescription: 'toolMcrs.machines.emptyHint',
    columns: [
      {
        key: 'name',
        header: 'toolMcrs.machines.col.name',
        type: 'text',
        value: machineName,
        mobilePriority: 1,
      },
      {
        key: 'gpu',
        header: 'toolMcrs.machines.col.gpu',
        type: 'text',
        value: gpuText,
        mobilePriority: 2,
      },
      {
        key: 'price',
        header: 'toolMcrs.machines.col.price',
        type: 'text',
        value: (row) => usd(row.pricePerHour),
        mono: true,
        mobilePriority: 2,
        width: '130px',
      },
      {
        key: 'status',
        header: 'toolMcrs.machines.col.status',
        type: 'custom',
        customTemplateKey: 'status',
        mobilePriority: 1,
        width: '150px',
      },
      {
        key: 'rental',
        header: 'toolMcrs.machines.col.rental',
        type: 'custom',
        customTemplateKey: 'rental',
        mobilePriority: 3,
      },
    ],
    rowActions: withActions ? [
      { id: 'stop', icon: 'pi pi-stop', label: 'toolMcrs.machines.stop', visible: (row) => row.status !== 'STOPPED', disabled: () => busyId !== null, loading: (row) => busyId === row.id, testId: (row) => `tm-machine-stop-${row.id}` },
      { id: 'destroy', icon: 'pi pi-trash', label: 'toolMcrs.machines.destroy', danger: true, disabled: () => busyId !== null, testId: (row) => `tm-machine-destroy-${row.id}` },
    ] : [],
  };
}
