import { NgModule } from '@angular/core';
import { CommonModule } from '@angular/common';
import { RouterModule } from '@angular/router';
import { SharedModule } from '@shared/shared.module';
import { provideWorkflowApi } from './api/workflow-api.providers';
import { FlowListPage } from './pages/flow-list/flow-list.page';
import { FlowEditorPlaceholderPage, workflowRoutes } from './workflow.routes';
import { BlockPaletteComponent } from './pages/flow-editor/panels/block-palette/block-palette.component';
import { CheckBarComponent } from './pages/flow-editor/panels/check-bar/check-bar.component';
import { EdgePanelComponent } from './pages/flow-editor/panels/edge-panel/edge-panel.component';
import { ModelPickerComponent } from './pages/flow-editor/panels/model-picker/model-picker.component';
import { NodePanelComponent } from './pages/flow-editor/panels/node-panel/node-panel.component';
import { NodeRoutesComponent } from './pages/flow-editor/panels/node-routes/node-routes.component';

@NgModule({
  declarations: [
    FlowListPage,
    FlowEditorPlaceholderPage,
    BlockPaletteComponent,
    CheckBarComponent,
    EdgePanelComponent,
    ModelPickerComponent,
    NodePanelComponent,
    NodeRoutesComponent,
  ],
  imports: [CommonModule, SharedModule, RouterModule.forChild(workflowRoutes)],
  providers: provideWorkflowApi(),
})
export class WorkflowModule {}
