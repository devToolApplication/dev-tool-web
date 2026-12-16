import type { TokenErrorDto } from './token-error.dto';
import type { TokenError } from './token-error.model';

export function toTokenError(dto: TokenErrorDto): TokenError {
  const at = new Date(dto.at);
  return {
    at: Number.isNaN(at.getTime()) ? null : at,
    clientId: dto.clientId,
    code: dto.code,
    message: dto.message ?? null,
    messageKey: dto.messageKey ?? null,
    state: dto.state ?? null,
    attempts: dto.attempts ?? null,
  };
}
