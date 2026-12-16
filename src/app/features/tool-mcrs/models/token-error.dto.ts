import type { TokenClientId } from './token-client-status';

export const TOKEN_ERROR_STATES = ['SELF_RECOVERED', 'MANUAL', 'OPEN'] as const;
export type TokenErrorState = (typeof TOKEN_ERROR_STATES)[number];

export interface TokenErrorDto {
  readonly at: string;
  readonly clientId: TokenClientId;
  readonly code: 'TOOL_01' | 'TOOL_02';
  readonly message?: string | null;
  readonly messageKey?: string | null;
  readonly state?: TokenErrorState | null;
  readonly attempts?: number | null;
}
