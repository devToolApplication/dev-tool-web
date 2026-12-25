import { describe, expect, it } from 'vitest';
import { aiAgentRoutes } from './ai-agent.routes';
import { APP_MODULES } from '../../app-shell/navigation/config/app-modules.config';

describe('AI Agent routes', () => {
  it('/secrets requires AI_AGENT_SECRET_WRITE', () => {
    expect(aiAgentRoutes.find((route) => route.path === 'secrets')).toMatchObject({
      canActivate: expect.any(Array),
      data: { permissions: ['AI_AGENT_SECRET_WRITE'] },
    });
  });

  it('menu có mục Secret tại /ai-agent/secrets', () => {
    const item = APP_MODULES.find((module) => module.id === 'aiAgent')?.groups
      .flatMap((group) => group.items)
      .find((entry) => entry.id === 'aiAgent.secrets');
    expect(item).toMatchObject({
      label: 'aiAgent.nav.secrets',
      route: '/ai-agent/secrets',
      permissions: ['AI_AGENT_SECRET_WRITE'],
    });
  });
});
