import { inject } from '@angular/core';
import type { ResolveFn, Routes } from '@angular/router';
import { permissionGuard } from '@core/auth/permission.guard';
import { ProviderAccountsPage } from './pages/provider-accounts/provider-accounts.page';
import { TokenUsagePage } from './pages/token-usage/token-usage.page';
import { TokenUsageStore } from './stores/token-usage.store';

const loadTokenUsage: ResolveFn<boolean> = () => {
  inject(TokenUsageStore).load();
  return true;
};

export const aiAgentRoutes: Routes = [
  { path: '', pathMatch: 'full', redirectTo: 'provider-accounts' },
  {
    path: 'provider-accounts',
    component: ProviderAccountsPage,
    canActivate: [permissionGuard],
    data: { permissions: ['AI_SDK_ACCOUNT_MANAGE'], title: 'aiAgent.providerAccounts.title' },
  },
  {
    path: 'token-usage',
    component: TokenUsagePage,
    canActivate: [permissionGuard],
    resolve: { loaded: loadTokenUsage },
    data: { permissions: ['AI_SDK_ACCOUNT_MANAGE'], title: 'aiAgent.tokenUsage.title' },
  },
];
