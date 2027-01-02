import { describe, expect, it } from 'vitest';
import { allNavItems, APP_MODULES } from '../../../../app-shell/navigation/config/app-modules.config';
import translations from '../../../../core/i18n/features/ai-agent.i18n.json';

const requiredKeys = [
  'aiAgent.tokenUsage.title', 'aiAgent.tokenUsage.subtitle', 'aiAgent.tokenUsage.range7d', 'aiAgent.tokenUsage.range30d',
  'aiAgent.tokenUsage.customRange', 'aiAgent.tokenUsage.provider', 'aiAgent.tokenUsage.model', 'aiAgent.tokenUsage.refresh',
  'aiAgent.tokenUsage.total', 'aiAgent.tokenUsage.newInput', 'aiAgent.tokenUsage.cachedInput', 'aiAgent.tokenUsage.output',
  'aiAgent.tokenUsage.today', 'aiAgent.tokenUsage.tasks', 'aiAgent.tokenUsage.chart', 'aiAgent.tokenUsage.models',
  'aiAgent.tokenUsage.days', 'aiAgent.tokenUsage.csv', 'aiAgent.tokenUsage.emptyTitle', 'aiAgent.tokenUsage.emptyDescription',
  'aiAgent.tokenUsage.error', 'aiAgent.tokenUsage.retry', 'aiAgent.tokenUsage.flows', 'aiAgent.tokenUsage.flowSteps',
  'aiAgent.tokenUsage.noDiagramPermission', 'aiAgent.tokenUsage.legacySteps', 'aiAgent.tokenUsage.noSteps',
  'aiAgent.tokenUsage.calls', 'aiAgent.tokenUsage.reruns', 'aiAgent.tokenUsage.average', 'aiAgent.tokenUsage.share',
];

describe('token usage registry', () => {
  it('registers the screen in the AI Agent menu with the SDK account permission', () => {
    const item = allNavItems(APP_MODULES).find((navItem) => navItem.route === '/ai-agent/token-usage');

    expect(item).toMatchObject({ id: 'aiAgent.tokenUsage', permissions: ['AI_SDK_ACCOUNT_MANAGE'] });
  });

  it('provides every token usage translation in Vietnamese and English', () => {
    const locales = translations as unknown as Record<'vi' | 'en', Record<string, string>>;

    for (const locale of ['vi', 'en'] as const) {
      for (const key of requiredKeys) {
        expect(locales[locale][key], `${locale}: ${key}`).toBeTruthy();
      }
    }
  });
});
