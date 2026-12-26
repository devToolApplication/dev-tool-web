import type { VaultEntry } from './vault-entry.model';

export function matchesLogin(entry: VaultEntry, email: string): boolean {
  let hostname: string;
  try {
    hostname = new URL(entry.site.includes('://') ? entry.site : `https://${entry.site}`).hostname.toLowerCase();
  } catch {
    return false;
  }
  if (hostname.startsWith('www.')) hostname = hostname.slice(4);
  return hostname === 'chatgpt.com' && entry.username.trim().toLowerCase() === email.trim().toLowerCase();
}
