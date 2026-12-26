import { describe, expect, it } from 'vitest';
import { matchesLogin } from './vault-match';

describe('matchesLogin', () => {
  it('matches a ChatGPT URL and an email case-insensitively', () => {
    expect(matchesLogin({ id: 'cred-1', site: 'https://www.chatgpt.com/auth', username: 'Owner@Example.test' }, 'owner@example.test')).toBe(true);
  });

  it('does not match another OpenAI hostname', () => {
    expect(matchesLogin({ id: 'cred-1', site: 'chat.openai.com', username: 'owner@example.test' }, 'owner@example.test')).toBe(false);
  });

  it('does not match a username with an extra prefix', () => {
    expect(matchesLogin({ id: 'cred-1', site: 'chatgpt.com', username: 'xowner@example.test' }, 'owner@example.test')).toBe(false);
  });
});
