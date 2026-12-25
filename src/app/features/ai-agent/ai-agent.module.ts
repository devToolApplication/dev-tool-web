import { CommonModule } from '@angular/common';
import { NgModule } from '@angular/core';
import { ReactiveFormsModule } from '@angular/forms';
import { RouterModule } from '@angular/router';
import { SharedModule } from '@shared/shared.module';
import { aiAgentRoutes } from './ai-agent.routes';
import { SecretFormDrawerComponent } from './pages/secrets/panels/secret-form-drawer.component';
import { SecretsPage } from './pages/secrets/secrets.page';

@NgModule({
  declarations: [SecretsPage, SecretFormDrawerComponent],
  imports: [CommonModule, ReactiveFormsModule, SharedModule, RouterModule.forChild(aiAgentRoutes)],
})
export class AiAgentModule {}
