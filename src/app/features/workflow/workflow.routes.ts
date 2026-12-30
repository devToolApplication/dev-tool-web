import type { Routes } from '@angular/router';
import { permissionGuard } from '@core/auth/permission.guard';
import { FlowListPage } from './pages/flow-list/flow-list.page';
import { FlowEditorPage } from './pages/flow-editor/flow-editor.page';
import { unsavedChangesGuard } from './unsaved-changes.guard';
import { RunTimelinePage } from './pages/run-timeline/run-timeline.page';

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
  {
    path: 'runs/:runId',
    component: RunTimelinePage,
    canActivate: [permissionGuard],
    data: {
      permissions: ['AI_AGENT_READ', 'NOVEL_TRANSLATE_READ'],
      permissionsMode: 'any',
      title: 'workflow.runs.title',
    },
  },
];

export { WORKFLOW_ROUTES } from './workflow.constants';
