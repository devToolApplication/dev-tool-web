import type { Type } from '@angular/core';
import type { Routes } from '@angular/router';
import { permissionGuard } from '@core/auth/permission.guard';
import type { AppPermission } from '@core/auth/permission.service';

export const JOB_SCHEDULER_READ: AppPermission[] = ['JOB_SCHEDULER_READ'];

export function guarded(path: string, permissions: AppPermission[], title: string, component: Type<unknown>): Routes[number] {
  return {
    path,
    component,
    canActivate: [permissionGuard],
    data: { permissions, title },
  };
}

/** Các màn được thêm dần: danh mục service ở Task 10. */
export const jobSchedulerRoutes: Routes = [{ path: '', pathMatch: 'full', redirectTo: 'services' }];
