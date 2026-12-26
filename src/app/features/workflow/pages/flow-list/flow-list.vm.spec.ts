import { describe, expect, it } from 'vitest';
import { formatDateTime } from '@shared/utils/date-time';
import type { FlowSummaryDto } from '../../models/workflow.dto';
import { buildFlowListTableConfig } from './flow-list.vm';

const flow: FlowSummaryDto = {
  key: 'translation.chapter',
  name: 'Dịch một chương',
  publishedVersion: 3,
  hasDraft: true,
  updatedAt: null,
};

describe('buildFlowListTableConfig', () => {
  it('shows flow name, published version, draft badge cell, and formatted update time', () => {
    const config = buildFlowListTableConfig();

    expect(config.rowKey(flow)).toBe('translation.chapter');
    expect(config.columns.map((column) => column.header)).toEqual([
      'workflow.flows.columns.name',
      'workflow.flows.columns.publishedVersion',
      'workflow.flows.columns.draft',
      'workflow.flows.columns.updatedAt',
    ]);
    expect(config.columns[0].value?.(flow)).toBe('Dịch một chương');
    expect(config.columns[1].value?.(flow)).toBe('3');
    expect(config.columns[2]).toMatchObject({ type: 'custom', customTemplateKey: 'draft' });
    expect(config.columns[3].value?.(flow)).toBe('—');
  });

  it('renders the available published version and formats a non-null update date', () => {
    const config = buildFlowListTableConfig();
    const updatedFlow = { ...flow, updatedAt: '2026-12-26T10:00:00Z' };

    expect(config.columns[1].value?.({ ...flow, publishedVersion: null })).toBe('—');
    expect(config.columns[3].value?.(updatedFlow)).toBe(formatDateTime(updatedFlow.updatedAt));
  });
});
