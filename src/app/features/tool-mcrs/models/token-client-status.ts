import type { BadgeVariant } from '@shared/ui/data-display/badge/badge.component';

export const TOKEN_CLIENT_IDS = ['tool-mcrs', 'trade-bot-ai'] as const;
export type TokenClientId = (typeof TOKEN_CLIENT_IDS)[number];

export const TOKEN_CLIENT_STATUSES = ['OK', 'ERROR', 'UNKNOWN'] as const;
export type TokenClientStatus = (typeof TOKEN_CLIENT_STATUSES)[number];

export interface TokenClientStatusBadge {
  readonly label: string;
  readonly variant: Extract<BadgeVariant, 'success' | 'warning' | 'danger'>;
}

export const TOKEN_CLIENT_STATUS_BADGES: Record<TokenClientStatus, TokenClientStatusBadge> = {
  OK: { label: 'toolMcrs.connection.status.ok', variant: 'success' },
  ERROR: { label: 'toolMcrs.connection.status.error', variant: 'danger' },
  UNKNOWN: { label: 'toolMcrs.connection.status.unknown', variant: 'warning' },
};

export const TOKEN_CLIENT_LABEL_KEYS: Record<TokenClientId, { readonly title: string; readonly purpose: string }> = {
  'tool-mcrs': {
    title: 'toolMcrs.connection.client.toolMcrs.title',
    purpose: 'toolMcrs.connection.client.toolMcrs.purpose',
  },
  'trade-bot-ai': {
    title: 'toolMcrs.connection.client.tradeBotAi.title',
    purpose: 'toolMcrs.connection.client.tradeBotAi.purpose',
  },
};
