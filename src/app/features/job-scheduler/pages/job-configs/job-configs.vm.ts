import type { ParamMap } from '@angular/router';
import type { TableConfig } from '@shared/ui/patterns/table/table-config.model';
import type { JobConfigRow, JobConfigSearchCriteria } from '../../models/job-config.model';

export const JOB_CONFIGS_PAGE_SIZE = 10;

export const enabledFilterValue = (enabled: boolean | null | undefined): 'all' | 'on' | 'off' =>
  enabled === true ? 'on' : enabled === false ? 'off' : 'all';

const integer = (raw: string | null, minimum: number, fallback: number): number => {
  if (raw === null || !/^\d+$/.test(raw)) return fallback;
  const parsed = Number(raw);
  return parsed >= minimum ? parsed : fallback;
};

export function criteriaFromQuery(
  query: ParamMap,
): JobConfigSearchCriteria & { readonly page: number; readonly size: number } {
  const enabled = query.get('enabled');
  const status = query.get('lastStatus');
  return {
    keyword: query.get('keyword')?.trim() || null,
    enabled: enabled === 'true' ? true : enabled === 'false' ? false : null,
    lastStatus: status === 'SUCCESS' || status === 'FAILED' || status === 'SKIPPED' ? status : null,
    page: integer(query.get('page'), 0, 0),
    size: integer(query.get('size'), 1, JOB_CONFIGS_PAGE_SIZE),
  };
}

export function criteriaToQuery(
  criteria: JobConfigSearchCriteria & { readonly page: number; readonly size: number },
): Record<string, string | null> {
  return {
    keyword: criteria.keyword?.trim() || null,
    enabled: typeof criteria.enabled === 'boolean' ? String(criteria.enabled) : null,
    lastStatus: criteria.lastStatus ?? null,
    page: criteria.page > 0 ? String(criteria.page) : null,
    size: criteria.size !== JOB_CONFIGS_PAGE_SIZE ? String(criteria.size) : null,
  };
}

export function buildJobConfigsTableConfig(
  canWrite = true,
  canRun = true,
  isPending: (code: string) => boolean = () => false,
): TableConfig<JobConfigRow> {
  return {
    rowKey: (row) => row.code,
    mobileLayout: 'cards',
    emptyTitle: 'jobScheduler.jobs.empty',
    emptyDescription: 'jobScheduler.jobs.emptyHint',
    columns: [
      {
        key: 'job',
        header: 'jobScheduler.jobs.col.job',
        type: 'custom',
        customTemplateKey: 'job',
        mobilePriority: 1,
      },
      {
        key: 'target',
        header: 'jobScheduler.jobs.col.target',
        type: 'custom',
        customTemplateKey: 'target',
        mobilePriority: 2,
      },
      {
        key: 'schedule',
        header: 'jobScheduler.jobs.col.schedule',
        type: 'custom',
        customTemplateKey: 'schedule',
        mobilePriority: 3,
        hideBelow: 'md',
      },
      {
        key: 'enabled',
        header: 'jobScheduler.jobs.col.status',
        type: 'custom',
        customTemplateKey: 'enabled',
        mobilePriority: 2,
        width: '120px',
      },
      {
        key: 'lastRun',
        header: 'jobScheduler.jobs.col.lastRun',
        type: 'custom',
        customTemplateKey: 'lastRun',
        mobilePriority: 3,
      },
    ],
    rowActions: [
      { id: 'run', icon: 'pi pi-play', label: 'jobScheduler.jobs.run', visible: () => canRun, disabled: (row) => isPending(row.code), loading: (row) => isPending(row.code) },
      {
        id: 'toggle',
        icon: (row) => (row.enabled ? 'pi pi-pause' : 'pi pi-check-circle'),
        label: (row) => (row.enabled ? 'jobScheduler.jobs.disable' : 'jobScheduler.jobs.enable'),
        disabled: (row) => isPending(row.code),
        visible: () => canRun,
      },
      { id: 'history', icon: 'pi pi-history', label: 'jobScheduler.jobs.history' },
      { id: 'edit', icon: 'pi pi-pencil', label: 'jobScheduler.jobs.edit', visible: () => canWrite },
      { id: 'delete', icon: 'pi pi-trash', label: 'jobScheduler.jobs.delete', danger: true, visible: () => canWrite, disabled: (row) => isPending(row.code) },
    ],
  };
}
