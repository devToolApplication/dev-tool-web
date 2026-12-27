export interface VaultEntry {
  readonly id: string;
  readonly site: string;
  readonly username: string;
}

export interface NewVaultEntry {
  readonly title: string;
  readonly site: 'chatgpt.com' | 'claude.ai' | 'google.com';
  readonly username: string;
  readonly password: string;
  readonly totp?: string;
}
