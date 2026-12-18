import type { AppLanguage } from '@core/i18n/i18n.service';
import type { BadgeVariant } from '@shared/ui/data-display/badge/badge.component';
import type { KeyValueItem } from '@shared/ui/data-display/key-value-list/key-value-list.component';
import type { TableConfig } from '@shared/ui/patterns/table/table-config.model';
import type { RevealedToken, TokenClient, TokenClientBusyAction, TokenClientConfig } from '../../models/token-client.model';
import { TOKEN_CLIENT_LABEL_KEYS, TOKEN_CLIENT_STATUS_BADGES } from '../../models/token-client-status';
import { TOKEN_ERROR_STATE_BADGES } from '../../models/token-error.model';
import type { TokenError } from '../../models/token-error.model';

export interface OverallStatusVm {
  readonly title: string;
  readonly message: string;
  readonly variant: 'success' | 'warning' | 'danger';
}

export interface TokenBoxVm {
  readonly clientId: TokenClient['clientId'];
  readonly value: string | null;
  readonly visible: boolean;
  readonly busy: TokenClientBusyAction;
  readonly error: string | null;
  readonly autoHideIn: string;
  readonly expiresIn: string;
}

export interface TokenClientCardVm {
  readonly clientId: TokenClient['clientId'];
  readonly title: string;
  readonly purpose: string;
  readonly statusLabel: string;
  readonly statusVariant: BadgeVariant;
  readonly lastSuccessAt: string;
  readonly expiresIn: string;
  readonly retryCount: number | null;
  readonly roles: readonly string[] | null;
  readonly audiences: readonly string[] | null;
  readonly token: TokenBoxVm;
}

function pad(value: number): string {
  return String(value).padStart(2, '0');
}

function formatCountdown(expiresAt: Date | null, now: number): string {
  if (!expiresAt) {
    return 'toolMcrs.connection.common.notReported';
  }
  const seconds = Math.floor((expiresAt.getTime() - now) / 1000);
  if (seconds <= 0) {
    return 'toolMcrs.connection.client.expired';
  }
  const hours = Math.floor(seconds / 3600);
  const minutes = Math.floor((seconds % 3600) / 60);
  return `${pad(hours)}:${pad(minutes)}:${pad(seconds % 60)}`;
}

function formatDateTime(value: Date | null, language: AppLanguage): string {
  if (!value) {
    return 'toolMcrs.connection.common.notReported';
  }
  const locale = language === 'vi' ? 'vi-VN' : 'en-US';
  return new Intl.DateTimeFormat(locale, { dateStyle: 'medium', timeStyle: 'medium' }).format(value);
}

export function toOverallStatus(clients: readonly TokenClient[]): OverallStatusVm {
  if (clients.some((client) => client.status === 'ERROR')) {
    return {
      title: 'toolMcrs.connection.summary.errorTitle',
      message: 'toolMcrs.connection.summary.errorMessage',
      variant: 'danger',
    };
  }
  if (clients.some((client) => client.status === 'UNKNOWN')) {
    return {
      title: 'toolMcrs.connection.summary.unknownTitle',
      message: 'toolMcrs.connection.summary.unknownMessage',
      variant: 'warning',
    };
  }
  return {
    title: 'toolMcrs.connection.summary.okTitle',
    message: 'toolMcrs.connection.summary.okMessage',
    variant: 'success',
  };
}

export function toTokenClientCardVm(
  client: TokenClient,
  token: RevealedToken | undefined,
  busy: TokenClientBusyAction | undefined,
  tokenError: string | null | undefined,
  now: number,
  language: AppLanguage,
): TokenClientCardVm {
  const status = TOKEN_CLIENT_STATUS_BADGES[client.status];
  const clientLabels = TOKEN_CLIENT_LABEL_KEYS[client.clientId];
  const validToken = token && (!token.expiresAt || token.expiresAt.getTime() > now) ? token : null;
  return {
    clientId: client.clientId,
    title: client.label?.trim() || clientLabels.title,
    purpose: client.purposeKey || clientLabels.purpose,
    statusLabel: status.label,
    statusVariant: status.variant,
    lastSuccessAt: formatDateTime(client.lastSuccessAt, language),
    expiresIn: formatCountdown(client.expiresAt, now),
    retryCount: client.retryCount,
    roles: client.roles,
    audiences: client.audiences,
    token: {
      clientId: client.clientId,
      value: validToken?.value ?? null,
      visible: !!validToken && validToken.revealedUntil > now,
      busy: busy ?? null,
      error: tokenError ?? null,
      autoHideIn: formatAutoHide(validToken, now),
      expiresIn: formatCountdown(validToken?.expiresAt ?? null, now),
    },
  };
}

function formatAutoHide(token: RevealedToken | null, now: number): string {
  if (!token) {
    return 'toolMcrs.connection.common.notReported';
  }
  const expiresAt = token.expiresAt?.getTime() ?? Number.POSITIVE_INFINITY;
  return formatCountdown(new Date(Math.min(token.revealedUntil, expiresAt)), now);
}

export function toTokenClientConfigItems(config: TokenClientConfig): KeyValueItem[] {
  const backoff = config.backoffMs?.join(', ') ?? null;
  return [
    { label: 'toolMcrs.connection.config.tokenUri', value: config.tokenUri },
    { label: 'toolMcrs.connection.config.timeout', value: config.timeoutMs, type: 'number' },
    { label: 'toolMcrs.connection.config.attempts', value: config.retryAttempts, type: 'number' },
    // Backend chưa trả backoff thì ẩn dòng này, không hiện "Chưa được cung cấp" cho thông tin không tồn tại.
    ...(backoff ? [{ label: 'toolMcrs.connection.config.backoff', value: backoff }] : []),
    {
      label: 'toolMcrs.connection.config.refreshSkew',
      value: config.refreshSkewSeconds,
      type: 'number',
    },
  ];
}

export interface TokenErrorRow extends TokenError {
  readonly atLabel: string;
  readonly clientLabel: string;
  readonly stateLabel: string | null;
  readonly stateVariant: BadgeVariant | null;
}

export function toTokenErrorRows(
  errors: readonly TokenError[],
  language: AppLanguage,
): readonly TokenErrorRow[] {
  return errors.map((error) => {
    const stateBadge = error.state ? TOKEN_ERROR_STATE_BADGES[error.state] : null;
    return {
      ...error,
      atLabel: formatDateTime(error.at, language),
      clientLabel: TOKEN_CLIENT_LABEL_KEYS[error.clientId].title,
      stateLabel: stateBadge?.label ?? null,
      stateVariant: stateBadge?.variant ?? null,
    };
  });
}

export function buildTokenErrorTableConfig(_language: AppLanguage): TableConfig<TokenErrorRow> {
  return {
    rowKey: (error) => `${error.at?.getTime() ?? 'unknown'}-${error.clientId}-${error.code}`,
    mobileLayout: 'cards',
    emptyTitle: 'toolMcrs.connection.errors.emptyTitle',
    emptyDescription: 'toolMcrs.connection.errors.emptyDescription',
    columns: [
      {
        key: 'at',
        header: 'toolMcrs.connection.errors.column.at',
        type: 'text',
        value: (error) => error.atLabel,
        mobilePriority: 1,
        width: '1.2fr',
      },
      {
        key: 'client',
        header: 'toolMcrs.connection.errors.column.client',
        type: 'custom',
        customTemplateKey: 'client',
        mobilePriority: 2,
        width: '1fr',
      },
      {
        key: 'code',
        header: 'toolMcrs.connection.errors.column.code',
        type: 'text',
        value: (error) => error.code,
        mono: true,
        hideBelow: 'md',
      },
      {
        key: 'message',
        header: 'toolMcrs.connection.errors.column.message',
        type: 'custom',
        customTemplateKey: 'message',
        mobilePriority: 3,
        width: '2fr',
      },
      {
        key: 'state',
        header: 'toolMcrs.connection.errors.column.state',
        type: 'custom',
        customTemplateKey: 'state',
        width: '1fr',
        hideBelow: 'lg',
      },
      {
        key: 'attempts',
        header: 'toolMcrs.connection.errors.column.attempts',
        type: 'number',
        value: (error) => error.attempts,
        width: '0.6fr',
        hideBelow: 'xl',
      },
    ],
  };
}
