import type { Routes } from '@angular/router';
import { permissionGuard } from '@core/auth/permission.guard';
import { ProviderAccountsPage } from './pages/provider-accounts/provider-accounts.page';

export const aiAgentRoutes: Routes = [
  { path: '', pathMatch: 'full', redirectTo: 'provider-accounts' },
  { path: 'provider-accounts', component: ProviderAccountsPage, canActivate: [permissionGuard], data: { permissions: ['AI_SDK_ACCOUNT_MANAGE'], title: 'aiAgent.providerAccounts.title' } },
];
