import { CommonModule } from '@angular/common';
import { NgModule } from '@angular/core';
import { ReactiveFormsModule } from '@angular/forms';
import { RouterModule } from '@angular/router';
import { SharedModule } from '@shared/shared.module';
import { jobSchedulerRoutes } from './job-scheduler.routes';
import { ServiceTargetsKpisComponent } from './pages/service-targets/service-targets-kpis.component';
import { ServiceTargetDrawerComponent } from './pages/service-targets/dialogs/service-target-drawer.component';
import { ServiceTargetsPage } from './pages/service-targets/service-targets.page';
import { JobConfigsPage } from './pages/job-configs/job-configs.page';
import { JobConfigDrawerComponent } from './pages/job-configs/dialogs/job-config-drawer.component';
import { JobRunsDrawerComponent } from './pages/job-configs/dialogs/job-runs-drawer.component';

@NgModule({
  declarations: [
    ServiceTargetsPage,
    ServiceTargetsKpisComponent,
    ServiceTargetDrawerComponent,
    JobConfigsPage,
    JobConfigDrawerComponent,
    JobRunsDrawerComponent,
  ],
  imports: [
    CommonModule,
    ReactiveFormsModule,
    SharedModule,
    RouterModule.forChild(jobSchedulerRoutes),
  ],
})
export class JobSchedulerModule {}
