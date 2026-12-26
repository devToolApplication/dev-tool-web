export interface QuotaWindowDto {
  usedPercent: number;
  windowMinutes: number | null;
  resetsAt: string | null;
}

export interface ProviderAccountDto {
  id: string;
  provider: 'CODEX' | 'CLAUDE' | 'AGY';
  authType: 'LOGIN' | 'API_KEY' | 'TOKEN';
  label: string;
  status: 'ACTIVE' | 'DISABLED' | 'NEEDS_LOGIN';
  maxConcurrent: number;
  running: number;
  cooldownUntil: string | null;
  plan: string | null;
  windows: QuotaWindowDto[];
  quotaReadAt: string | null;
  lastUsedAt: string | null;
  createdAt: string;
  updatedAt: string;
}

export interface LoginDto {
  loginId: string;
  status: 'PENDING' | 'COMPLETED' | 'FAILED' | 'EXPIRED';
  verificationUrl: string;
  userCode: string;
  expiresAt: string;
  accountId: string | null;
  errorMessage: string | null;
}
