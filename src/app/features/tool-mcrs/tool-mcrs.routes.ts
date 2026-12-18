import type { Routes } from '@angular/router';
import { permissionGuard } from '@core/auth/permission.guard';
import { ConnectionPage } from './pages/connection/connection.page';
import { CredentialsPage } from './pages/credentials/credentials.page';

export const toolMcrsRoutes: Routes = [
  { path: '', pathMatch: 'full', redirectTo: 'connection' },
  {
    path: 'connection',
    component: ConnectionPage,
    canActivate: [permissionGuard],
    data: { permissions: ['TOOL_READ'], title: 'toolMcrs.connection.title' },
  },
  {
    path: 'credentials',
    component: CredentialsPage,
    canActivate: [permissionGuard],
    data: { permissions: ['TOOL_VAULT_READ'], title: 'toolMcrs.credentials.title' },
  },
];
