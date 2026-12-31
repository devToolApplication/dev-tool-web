import { NgModule } from '@angular/core';
import { CommonModule } from '@angular/common';
import { RouterModule } from '@angular/router';
import { SharedModule } from '@shared/shared.module';
import { provideWorkflowApi } from './api/workflow-api.providers';
import { FlowListPage } from './pages/flow-list/flow-list.page';
import { workflowRoutes } from './workflow.routes';
import { FlowEditorPage } from './pages/flow-editor/flow-editor.page';
import { CheckBarComponent } from './pages/flow-editor/panels/check-bar/check-bar.component';
import { EditorToolbarComponent } from './pages/flow-editor/panels/editor-toolbar/editor-toolbar.component';
import { PromptDrawerComponent } from './components/prompt-drawer/prompt-drawer.component';
import { RunTimelinePage } from './pages/run-timeline/run-timeline.page';
import { RunTimelineStepsTabComponent } from './pages/run-timeline/tabs/run-timeline-steps-tab.component';
import { RunTimelineDiagramTabComponent } from './pages/run-timeline/tabs/run-timeline-diagram-tab.component';
import { AiResultDrawerComponent } from './components/ai-result-drawer/ai-result-drawer.component';

@NgModule({
  declarations: [
    FlowListPage,
    FlowEditorPage,
    EditorToolbarComponent,
    PromptDrawerComponent,
    CheckBarComponent,
    RunTimelinePage,
    RunTimelineStepsTabComponent,
    RunTimelineDiagramTabComponent,
    AiResultDrawerComponent,
  ],
  imports: [CommonModule, SharedModule, RouterModule.forChild(workflowRoutes)],
  providers: provideWorkflowApi(),
})
export class WorkflowModule {}
