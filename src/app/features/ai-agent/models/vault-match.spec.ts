import { describe, expect, it } from 'vitest';
import { matchesLogin } from './vault-match';
import type { VaultEntry } from './vault-entry.model';

const entry = (site: string): VaultEntry => ({ id: 'cred-1', site, username: 'user@example.com' });

describe('matchesLogin', () => {
  it('only matches an email on the requested provider site', () => {
    expect(matchesLogin(entry('chatgpt.com'), 'user@example.com', 'chatgpt.com')).toBe(true);
    expect(matchesLogin(entry('claude.ai'), 'user@example.com', 'claude.ai')).toBe(true);
    expect(matchesLogin(entry('chatgpt.com'), 'user@example.com', 'claude.ai')).toBe(false);
  });
  it('matches an AGY email on Google', () => {
    expect(matchesLogin(entry('google.com'), 'user@example.com', 'google.com')).toBe(true);
  });
});
