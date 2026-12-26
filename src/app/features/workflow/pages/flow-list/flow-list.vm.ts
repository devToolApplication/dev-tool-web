import { formatDateTime } from '@shared/utils/date-time';
import type { TableConfig } from '@shared/ui/patterns/table/table-config.model';
import type { FlowSummaryDto } from '../../models/workflow.dto';

export function buildFlowListTableConfig(): TableConfig<FlowSummaryDto> {
  return {
    rowKey: (flow) => flow.key,
    rowAriaLabel: (flow) => flow.name,
    mobileLayout: 'cards',
    emptyTitle: 'workflow.flows.empty.title',
    emptyDescription: 'workflow.flows.empty.description',
    columns: [
      {
        key: 'name',
        header: 'workflow.flows.columns.name',
        type: 'text',
        value: (flow) => flow.name,
        mobilePriority: 1,
      },
      {
        key: 'publishedVersion',
        header: 'workflow.flows.columns.publishedVersion',
        type: 'text',
        value: (flow) => flow.publishedVersion === null ? '—' : String(flow.publishedVersion),
        mobilePriority: 2,
      },
      {
        key: 'draft',
        header: 'workflow.flows.columns.draft',
        type: 'custom',
        customTemplateKey: 'draft',
        mobilePriority: 3,
      },
      {
        key: 'updatedAt',
        header: 'workflow.flows.columns.updatedAt',
        type: 'text',
        value: (flow) => formatDateTime(flow.updatedAt),
      },
    ],
  };
}
