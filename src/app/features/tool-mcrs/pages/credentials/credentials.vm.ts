import type { ParamMap } from '@angular/router';
import type { TableConfig } from '@shared/ui/patterns/table/table-config.model';
import type { CredentialSearchCriteria, CredentialSummary } from '../../models/credential.model';
import { CREDENTIALS_PAGE_SIZE } from '../../stores/credentials.store';

const toInt = (raw: string | null, min: number, fallback: number): number => {
  if (raw === null || !/^\d+$/.test(raw)) {
    return fallback;
  }
  const value = Number(raw);
  return value >= min ? value : fallback;
};

export function criteriaFromQuery(query: ParamMap): CredentialSearchCriteria {
  return {
    q: query.get('q')?.trim() || null,
    page: toInt(query.get('page'), 0, 0),
    size: toInt(query.get('size'), 1, CREDENTIALS_PAGE_SIZE),
  };
}

export function criteriaToQuery(criteria: CredentialSearchCriteria): Record<string, string | null> {
  return {
    q: criteria.q?.trim() || null,
    page: criteria.page > 0 ? String(criteria.page) : null,
    size: criteria.size !== CREDENTIALS_PAGE_SIZE ? String(criteria.size) : null,
  };
}

export function formatUpdatedAt(value: Date | null, locale: string): string {
  return value
    ? new Intl.DateTimeFormat(locale, { dateStyle: 'medium', timeStyle: 'short' }).format(value)
    : '';
}

export function buildCredentialsTableConfig(): TableConfig<CredentialSummary> {
  return {
    rowKey: (row) => row.id,
    mobileLayout: 'cards',
    emptyTitle: 'toolMcrs.credentials.empty',
    emptyDescription: 'toolMcrs.credentials.emptyHint',
    columns: [
      { key: 'site', header: 'toolMcrs.credentials.col.site', type: 'custom', customTemplateKey: 'site', mobilePriority: 1 },
      { key: 'username', header: 'toolMcrs.credentials.col.username', type: 'text', value: (row) => row.username, mono: true, mobilePriority: 2 },
      { key: 'totp', header: 'toolMcrs.credentials.col.totp', type: 'custom', customTemplateKey: 'totp', mobilePriority: 3, width: '110px' },
      { key: 'updatedAt', header: 'toolMcrs.credentials.col.updatedAt', type: 'custom', customTemplateKey: 'updatedAt', hideBelow: 'md', width: '180px' },
      { key: 'actions', header: 'toolMcrs.credentials.col.actions', type: 'custom', customTemplateKey: 'actions', mobilePriority: 3, width: '110px' },
    ],
  };
}
