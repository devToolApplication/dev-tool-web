import type { ProviderAccountDto } from './provider-account.dto';
import type { ProviderAccount } from './provider-account.model';

export function toProviderAccount(dto: Partial<ProviderAccountDto> & Pick<ProviderAccountDto, 'id' | 'provider' | 'authType' | 'label' | 'status' | 'maxConcurrent' | 'running' | 'createdAt' | 'updatedAt'>): ProviderAccount {
  return {
    id: dto.id, provider: dto.provider, authType: dto.authType, label: dto.label, status: dto.status,
    credentialId: dto.credentialId ?? null,
    maxConcurrent: dto.maxConcurrent, running: dto.running, cooldownUntil: dto.cooldownUntil ?? null,
    plan: dto.plan ?? null, windows: dto.windows ?? [], quotaReadAt: dto.quotaReadAt ?? null,
    lastUsedAt: dto.lastUsedAt ?? null, createdAt: dto.createdAt, updatedAt: dto.updatedAt,
  };
}
