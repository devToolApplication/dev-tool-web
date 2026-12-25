import type { TableConfig } from '@shared/ui/patterns/table/table-config.model';
import type { TtsProfile } from '../../models/tts-profile.model';

export function buildTtsProfilesTableConfig(withActions: boolean): TableConfig<TtsProfile> {
  const col = 'toolMcrs.ttsProfiles.col.';
  return {
    rowKey: (row) => row.llmType,
    mobileLayout: 'cards',
    emptyTitle: 'toolMcrs.ttsProfiles.empty',
    emptyDescription: 'toolMcrs.ttsProfiles.emptyHint',
    columns: [
      { key: 'name', header: `${col}name`, type: 'custom', customTemplateKey: 'name', mobilePriority: 1 },
      { key: 'gpu', header: `${col}gpu`, type: 'text', value: (row) => row.gpuNames.join(', '), mobilePriority: 2 },
      {
        key: 'price',
        header: `${col}price`,
        type: 'text',
        value: (row) => `$${row.maxPricePerHour.toFixed(3)}`,
        mono: true,
        mobilePriority: 2,
        width: '150px',
      },
      { key: 'voices', header: `${col}voices`, type: 'text', value: (row) => String(row.voices.length), mobilePriority: 3, width: '110px' },
      { key: 'enabled', header: `${col}status`, type: 'custom', customTemplateKey: 'enabled', mobilePriority: 1, width: '130px' },
    ],
    rowActions: withActions ? [
      { id: 'edit', icon: 'pi pi-pencil', label: 'toolMcrs.ttsProfiles.edit', testId: (row) => `tm-tts-edit-${row.llmType}` },
      { id: 'delete', icon: 'pi pi-trash', label: 'toolMcrs.ttsProfiles.delete', danger: true, testId: (row) => `tm-tts-delete-${row.llmType}` },
    ] : [],
  };
}
