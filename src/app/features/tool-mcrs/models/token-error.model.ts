import type { BadgeVariant } from '@shared/ui/data-display/badge/badge.component';
import type { TokenClientId } from './token-client-status';
import type { TokenErrorState } from './token-error.dto';

export interface TokenError {
  readonly at: Date | null;
  readonly clientId: TokenClientId;
  readonly code: 'TOOL_01' | 'TOOL_02';
  readonly message: string | null;
  readonly messageKey: string | null;
  readonly state: TokenErrorState | null;
  readonly attempts: number | null;
}

export interface TokenErrorStateBadge {
  readonly label: string;
  readonly variant: Extract<BadgeVariant, 'success' | 'warning' | 'danger'>;
}

export const TOKEN_ERROR_STATE_BADGES: Record<TokenErrorState, TokenErrorStateBadge> = {
  SELF_RECOVERED: { label: 'toolMcrs.connection.errors.state.selfRecovered', variant: 'success' },
  MANUAL: { label: 'toolMcrs.connection.errors.state.manual', variant: 'warning' },
  OPEN: { label: 'toolMcrs.connection.errors.state.open', variant: 'danger' },
};
