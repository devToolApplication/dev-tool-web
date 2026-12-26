import { NgModule } from '@angular/core';
import { CommonModule } from '@angular/common';
import { RouterModule } from '@angular/router';
import { SharedModule } from '@shared/shared.module';
import { provideWorkflowApi } from './api/workflow-api.providers';
import { FlowListPage } from './pages/flow-list/flow-list.page';
import { FlowEditorPlaceholderPage, workflowRoutes } from './workflow.routes';

@NgModule({
  declarations: [FlowListPage, FlowEditorPlaceholderPage],
  imports: [CommonModule, SharedModule, RouterModule.forChild(workflowRoutes)],
  providers: provideWorkflowApi(),
})
export class WorkflowModule {}
