export interface Secret {
  id: string;
  category: string;
  code: string;
  name: string;
  enabled: boolean;
  description?: string;
}

export interface TtsKey {
  id: string;
  used: number;
  limit: number;
  status: 'READY' | 'EXHAUSTED' | 'INVALID' | 'DISABLED';
  resetAt: string;
}

export type SecretRow = Secret & { tts?: TtsKey };

export interface SecretRequest {
  category: string;
  code: string;
  name: string;
  secretValue?: string;
  enabled: boolean;
  description: string;
}

export interface SecretSearchCriteria {
  page: number;
  size: number;
  category?: string;
  keyword?: string;
  enabled?: boolean;
}
