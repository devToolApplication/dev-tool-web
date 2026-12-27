import type { VaultEntry } from './vault-entry.model';

export type VaultSite = 'chatgpt.com' | 'claude.ai' | 'google.com';

export function matchesLogin(entry: VaultEntry, email: string, site: VaultSite): boolean {
  let hostname: string;
  try {
    hostname = new URL(entry.site.includes('://') ? entry.site : `https://${entry.site}`).hostname.toLowerCase();
  } catch {
    return false;
  }
  if (hostname.startsWith('www.')) hostname = hostname.slice(4);
  return hostname === site && entry.username.trim().toLowerCase() === email.trim().toLowerCase();
}
