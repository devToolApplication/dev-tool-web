import type { Routes } from '@angular/router';
import { permissionGuard } from '@core/auth/permission.guard';
import { ConnectionPage } from './pages/connection/connection.page';
import { CredentialsPage } from './pages/credentials/credentials.page';

import { TtsProfilesPage } from './pages/tts-profiles/tts-profiles.page';
import { MachinesPage } from './pages/machines/machines.page';

export const toolMcrsRoutes: Routes = [
  { path: '', pathMatch: 'full', redirectTo: 'connection' },
  {
    path: 'connection',
    component: ConnectionPage,
    canActivate: [permissionGuard],
    data: { permissions: ['TOOL_READ'], title: 'toolMcrs.connection.title' },
  },
  {
    path: 'machines',
    component: MachinesPage,
    canActivate: [permissionGuard],
    data: { permissions: ['TOOL_READ'], title: 'toolMcrs.machines.title' },
  },
  {
    path: 'tts-profiles',
    component: TtsProfilesPage,
    canActivate: [permissionGuard],
    data: { permissions: ['TOOL_READ'], title: 'toolMcrs.ttsProfiles.title' },
  },
  {
    path: 'credentials',
    component: CredentialsPage,
    canActivate: [permissionGuard],
    data: { permissions: ['TOOL_VAULT_READ'], title: 'toolMcrs.credentials.title' },
  },
];
