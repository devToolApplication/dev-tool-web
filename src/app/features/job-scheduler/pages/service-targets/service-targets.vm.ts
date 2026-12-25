import type { ParamMap } from '@angular/router';
import type { TableConfig } from '@shared/ui/patterns/table/table-config.model';
import type { ServiceTargetRow, ServiceTargetSearchCriteria } from '../../models/service-target.model';
import type { ServiceCheckState } from '../../stores/service-targets.store';

export const SERVICE_TARGETS_PAGE_SIZE = 10;

type ChipVariant = 'success' | 'warning' | 'danger' | 'default';

const toInt = (raw: string | null, min: number, fallback: number): number => {
  if (raw === null || !/^\d+$/.test(raw)) return fallback;
  const n = Number(raw);
  return n >= min ? n : fallback;
};

/** Tiêu chí tìm kiếm từ query của URL; giá trị rác rơi về mặc định. */
export function criteriaFromQuery(q: ParamMap): Required<ServiceTargetSearchCriteria> {
  const enabled = q.get('enabled');
  return {
    keyword: q.get('keyword')?.trim() || null,
    enabled: enabled === 'true' ? true : enabled === 'false' ? false : null,
    page: toInt(q.get('page'), 0, 0),
    size: toInt(q.get('size'), 1, SERVICE_TARGETS_PAGE_SIZE),
  };
}

/** Tiêu chí ngược lại thành query URL, bỏ giá trị mặc định. */
export function criteriaToQuery(c: ServiceTargetSearchCriteria): Record<string, string | null> {
  return {
    keyword: c.keyword?.trim() || null,
    enabled: c.enabled === true || c.enabled === false ? String(c.enabled) : null,
    page: c.page > 0 ? String(c.page) : null,
    size: c.size !== SERVICE_TARGETS_PAGE_SIZE ? String(c.size) : null,
  };
}

export function connectionVariant(state: ServiceCheckState | undefined): ChipVariant {
  if (!state || state.state === 'checking') return 'default';
  return state.result.ok ? 'success' : 'danger';
}

export function buildServiceTargetsTableConfig(
  canWrite = true,
  canRun = true,
  isChecking: (code: string) => boolean = () => false,
  isRemoving: (code: string) => boolean = () => false,
): TableConfig<ServiceTargetRow> {
  return {
    rowKey: (r) => r.code,
    mobileLayout: 'cards',
    emptyTitle: 'jobScheduler.services.empty',
    emptyDescription: 'jobScheduler.services.emptyHint',
    rowClass: (r) => (r.enabled ? null : 'is-warning'),
    columns: [
      { key: 'service', header: 'jobScheduler.services.col.service', type: 'custom', customTemplateKey: 'service', mobilePriority: 1 },
      { key: 'baseUrl', header: 'jobScheduler.services.col.baseUrl', type: 'text', value: (r) => r.baseUrl, mono: true, hideBelow: 'md', mobilePriority: 2 },
      { key: 'auth', header: 'jobScheduler.services.col.auth', type: 'custom', customTemplateKey: 'auth', hideBelow: 'lg', width: '170px' },
      { key: 'status', header: 'jobScheduler.services.col.status', type: 'custom', customTemplateKey: 'status', mobilePriority: 2, width: '120px' },
      { key: 'connection', header: 'jobScheduler.services.col.connection', type: 'custom', customTemplateKey: 'connection', mobilePriority: 3, width: '170px' },
    ],
    rowActions: [
      { id: 'check', icon: 'pi pi-bolt', label: 'jobScheduler.services.check', visible: () => canRun, loading: (row) => isChecking(row.code), disabled: (row) => isChecking(row.code) },
      { id: 'edit', icon: 'pi pi-pencil', label: 'jobScheduler.services.edit', visible: () => canWrite },
      { id: 'delete', icon: 'pi pi-trash', label: 'jobScheduler.services.delete', danger: true, visible: () => canWrite, disabled: (row) => isRemoving(row.code), loading: (row) => isRemoving(row.code) },
    ],
  };
}
