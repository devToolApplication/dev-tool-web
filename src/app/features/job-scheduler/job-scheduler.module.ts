import { CommonModule } from '@angular/common';
import { NgModule } from '@angular/core';
import { ReactiveFormsModule } from '@angular/forms';
import { RouterModule } from '@angular/router';
import { SharedModule } from '@shared/shared.module';
import { jobSchedulerRoutes } from './job-scheduler.routes';
import { ServiceTargetsKpisComponent } from './pages/service-targets/service-targets-kpis.component';
import { ServiceTargetDrawerComponent } from './pages/service-targets/dialogs/service-target-drawer.component';
import { ServiceTargetsPage } from './pages/service-targets/service-targets.page';

@NgModule({
  declarations: [ServiceTargetsPage, ServiceTargetsKpisComponent, ServiceTargetDrawerComponent],
  imports: [CommonModule, ReactiveFormsModule, SharedModule, RouterModule.forChild(jobSchedulerRoutes)],
})
export class JobSchedulerModule {}
