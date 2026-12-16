import type { Routes } from '@angular/router';
import { permissionGuard } from '@core/auth/permission.guard';
import { ConnectionPage } from './pages/connection/connection.page';

export const toolMcrsRoutes: Routes = [
  { path: '', pathMatch: 'full', redirectTo: 'connection' },
  {
    path: 'connection',
    component: ConnectionPage,
    canActivate: [permissionGuard],
    data: { permissions: ['TOOL_READ'], title: 'toolMcrs.connection.title' },
  },
];
