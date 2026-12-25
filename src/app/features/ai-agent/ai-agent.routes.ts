import type { Routes } from '@angular/router';
import { permissionGuard } from '@core/auth/permission.guard';
import { SecretsPage } from './pages/secrets/secrets.page';

export const aiAgentRoutes: Routes = [
  { path: '', pathMatch: 'full', redirectTo: 'secrets' },
  {
    path: 'secrets',
    component: SecretsPage,
    canActivate: [permissionGuard],
    data: { permissions: ['AI_AGENT_SECRET_WRITE'], title: 'aiAgent.secrets.title' },
  },
];
