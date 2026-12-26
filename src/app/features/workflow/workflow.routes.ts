import { ChangeDetectionStrategy, Component } from '@angular/core';
import type { Routes } from '@angular/router';
import { permissionGuard } from '@core/auth/permission.guard';
import { FlowListPage } from './pages/flow-list/flow-list.page';

@Component({
  selector: 'wf-flow-editor-placeholder-page',
  standalone: false,
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: '',
})
export class FlowEditorPlaceholderPage {}

export const workflowRoutes: Routes = [
  { path: '', pathMatch: 'full', redirectTo: 'flows' },
  {
    path: 'flows',
    component: FlowListPage,
    canActivate: [permissionGuard],
    data: { permissions: ['AI_AGENT_READ'], title: 'workflow.flows.title' },
  },
  {
    path: 'flows/:key',
    component: FlowEditorPlaceholderPage,
    canActivate: [permissionGuard],
    data: { permissions: ['AI_AGENT_READ'], title: 'workflow.flows.title' },
  },
];

export { WORKFLOW_ROUTES } from './workflow.constants';
