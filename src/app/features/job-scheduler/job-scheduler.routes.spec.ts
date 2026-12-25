import { describe, expect, it } from 'vitest';
import { permissionGuard } from '@core/auth/permission.guard';
import { jobSchedulerRoutes } from './job-scheduler.routes';

describe('jobSchedulerRoutes', () => {
  it('mặc định chuyển tới jobs', () => {
    expect(jobSchedulerRoutes[0]).toMatchObject({ path: '', redirectTo: 'jobs' });
  });

  it('jobs được bảo vệ bằng permissionGuard và JOB_SCHEDULER_READ', () => {
    const route = jobSchedulerRoutes.find((r) => r.path === 'jobs');
    expect(route?.canActivate).toEqual([permissionGuard]);
    expect(route?.data).toMatchObject({
      permissions: ['JOB_SCHEDULER_READ'],
      title: 'jobScheduler.nav.jobs',
    });
  });

  it('services được bảo vệ bằng permissionGuard và JOB_SCHEDULER_READ', () => {
    const route = jobSchedulerRoutes.find((r) => r.path === 'services');
    expect(route?.canActivate).toEqual([permissionGuard]);
    expect(route?.data).toMatchObject({
      permissions: ['JOB_SCHEDULER_READ'],
      title: 'jobScheduler.nav.services',
    });
  });
});
