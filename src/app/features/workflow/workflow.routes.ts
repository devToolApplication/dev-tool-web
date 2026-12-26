import type { Routes } from '@angular/router';
import { permissionGuard } from '@core/auth/permission.guard';
import { FlowListPage } from './pages/flow-list/flow-list.page';
import { FlowEditorPage } from './pages/flow-editor/flow-editor.page';
import { unsavedChangesGuard } from './unsaved-changes.guard';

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
    component: FlowEditorPage,
    canActivate: [permissionGuard],
    canDeactivate: [unsavedChangesGuard],
    data: { permissions: ['AI_AGENT_READ'], title: 'workflow.flows.title' },
  },
];

export { WORKFLOW_ROUTES } from './workflow.constants';
