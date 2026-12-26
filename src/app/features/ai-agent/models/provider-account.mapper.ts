import type { ProviderAccountDto } from './provider-account.dto';
import type { ProviderAccount } from './provider-account.model';

export function toProviderAccount(_dto: Partial<ProviderAccountDto> & Pick<ProviderAccountDto, 'id' | 'provider' | 'authType' | 'label' | 'status' | 'maxConcurrent' | 'running' | 'createdAt' | 'updatedAt'>): ProviderAccount {
  throw new Error('not implemented');
}
