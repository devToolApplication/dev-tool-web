import type { TableConfig } from '@shared/ui/patterns/table/table-config.model';
import type { Machine } from '../../models/machine.model';

export const machineName = (row: Machine): string =>
  row.label ? `${row.label} (#${row.id})` : `#${row.id}`;

export const gpuText = (row: Machine): string =>
  row.gpuName ? `${row.gpuCount}× ${row.gpuName}` : '—';

export const usd = (value: number): string => `$${value.toFixed(3)}`;

export function buildMachinesTableConfig(withActions: boolean): TableConfig<Machine> {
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
      ...(withActions
        ? [
            {
              key: 'actions',
              header: 'toolMcrs.machines.col.actions',
              type: 'custom' as const,
              customTemplateKey: 'actions',
              mobilePriority: 3 as const,
              width: '210px',
            },
          ]
        : []),
    ],
  };
}
