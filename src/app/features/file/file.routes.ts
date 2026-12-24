import type { Routes } from '@angular/router';
import { permissionGuard } from '@core/auth/permission.guard';
import { FilesPage } from './pages/files/files.page';
import { SecretsPage } from './pages/secrets/secrets.page';
import { StoragesPage } from './pages/storages/storages.page';

export const fileRoutes: Routes = [
  { path: '', pathMatch: 'full', redirectTo: 'files' },
  {
    path: 'files',
    component: FilesPage,
    canActivate: [permissionGuard],
    data: { permissions: ['FILE_READ'], title: 'file.files.title' },
  },
  {
    path: 'storages',
    component: StoragesPage,
    canActivate: [permissionGuard],
    data: { permissions: ['FILE_READ'], title: 'file.storages.title' },
  },
  {
    path: 'secrets',
    component: SecretsPage,
    canActivate: [permissionGuard],
    data: { permissions: ['FILE_WRITE'], title: 'file.secrets.title' },
  },
];
