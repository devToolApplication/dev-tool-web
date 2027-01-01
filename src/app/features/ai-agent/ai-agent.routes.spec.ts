import { describe, expect, it } from 'vitest';
import { permissionGuard } from '@core/auth/permission.guard';
import { AI_AGENT_ROUTES } from './ai-agent.constants';
import { aiAgentRoutes } from './ai-agent.routes';
import { ProviderAccountsPage } from './pages/provider-accounts/provider-accounts.page';
import { TokenUsagePage } from './pages/token-usage/token-usage.page';

describe('aiAgentRoutes', () => {
  it('uses the planned path and AI_SDK_ACCOUNT_MANAGE permission', () => {
    expect(AI_AGENT_ROUTES).toEqual({ root: '/ai-agent', providerAccounts: '/ai-agent/provider-accounts', vault: '/tool-mcrs/credentials' });
    const route = aiAgentRoutes.find((item) => item.path === 'provider-accounts');
    expect(route?.component).toBe(ProviderAccountsPage);
    expect(route?.canActivate).toEqual([permissionGuard]);
    expect(route?.data?.['permissions']).toEqual(['AI_SDK_ACCOUNT_MANAGE']);
  });

  it('protects token usage with AI_SDK_ACCOUNT_MANAGE', () => {
    const route = aiAgentRoutes.find((item) => item.path === 'token-usage');

    expect(route?.component).toBe(TokenUsagePage);
    expect(route?.canActivate).toEqual([permissionGuard]);
    expect(route?.data?.['permissions']).toEqual(['AI_SDK_ACCOUNT_MANAGE']);
  });
});
