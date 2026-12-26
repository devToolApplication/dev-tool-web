import { describe, expect, it } from 'vitest';
import { permissionGuard } from '@core/auth/permission.guard';
import { FlowListPage } from './pages/flow-list/flow-list.page';
import { FlowEditorPlaceholderPage, workflowRoutes } from './workflow.routes';
import { WORKFLOW_ROUTES } from './workflow.constants';

describe('workflow routes', () => {
  it('builds list and detail paths', () => {
    expect(WORKFLOW_ROUTES.flows).toBe('/workflow/flows');
    expect(WORKFLOW_ROUTES.flow('translation.chapter')).toEqual(['/workflow/flows', 'translation.chapter']);
  });

  it('redirects the module root to the flow list', () => {
    expect(workflowRoutes[0]).toMatchObject({ path: '', pathMatch: 'full', redirectTo: 'flows' });
  });

  it('guards flows and flows/:key with AI_AGENT_READ', () => {
    for (const path of ['flows', 'flows/:key']) {
      const route = workflowRoutes.find((candidate) => candidate.path === path);
      expect(route?.canActivate).toEqual([permissionGuard]);
      expect(route?.data).toMatchObject({ permissions: ['AI_AGENT_READ'] });
    }
  });

  it('uses the list page for flows and an empty placeholder for flows/:key', () => {
    expect(workflowRoutes.find((route) => route.path === 'flows')?.component).toBe(FlowListPage);
    expect(workflowRoutes.find((route) => route.path === 'flows/:key')?.component).toBe(FlowEditorPlaceholderPage);
  });
});
