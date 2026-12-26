export interface QuotaWindowDto {
  readonly usedPercent: number;
  readonly windowMinutes: number | null;
  readonly resetsAt: string | null;
}

export interface ProviderAccountDto {
  readonly id: string;
  readonly provider: 'CODEX' | 'CLAUDE' | 'AGY';
  readonly authType: 'LOGIN' | 'API_KEY' | 'TOKEN';
  readonly label: string;
  readonly status: 'ACTIVE' | 'DISABLED' | 'NEEDS_LOGIN';
  readonly maxConcurrent: number;
  readonly running: number;
  readonly cooldownUntil: string | null;
  readonly plan: string | null;
  readonly windows: readonly QuotaWindowDto[];
  readonly quotaReadAt: string | null;
  readonly lastUsedAt: string | null;
  readonly createdAt: string;
  readonly updatedAt: string;
}

export interface LoginDto {
  readonly loginId: string;
  readonly status: 'PENDING' | 'COMPLETED' | 'FAILED' | 'EXPIRED';
  readonly verificationUrl: string;
  readonly userCode: string;
  readonly expiresAt: string;
  readonly accountId: string | null;
  readonly errorMessage: string | null;
}
