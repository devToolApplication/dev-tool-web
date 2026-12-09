import { NgModule } from '@angular/core';
import { CommonModule } from '@angular/common';
import { RouterModule, Routes } from '@angular/router';

import { SharedModule } from '@shared/shared.module';
import { ForbiddenComponent } from './error/pages/forbidden/forbidden.component';
import { NotFoundComponent } from './error/pages/not-found/not-found.component';
import { errorRoutes } from './error/error.routes';

const FEATURE_ROUTES: Routes = [...errorRoutes, { path: '**', redirectTo: '404' }];

const FEATURE_COMPONENTS = [ForbiddenComponent, NotFoundComponent];

@NgModule({
  declarations: [...FEATURE_COMPONENTS],
  imports: [CommonModule, RouterModule.forChild(FEATURE_ROUTES), SharedModule],
})
export class AppFeatureModule {}
