import { AppMenuItem } from '../side-menu/side-menu.component';

export const APP_LAYOUT_MENU: AppMenuItem[] = [
  {
    label: 'layout.menu.aiAgentMcrs',
    icon: 'pi pi-microchip-ai',
    items: [
      {
        label: 'layout.menu.aiAgentMcrsSecrets',
        icon: 'pi pi-key',
        routerLink: '/ai-agent-mcrs/secrets',
      },
      {
        label: 'layout.menu.aiAgentMcrsConfigs',
        icon: 'pi pi-sliders-h',
        routerLink: '/ai-agent-mcrs/configs',
      },
      {
        label: 'layout.menu.workflowProcess',
        icon: 'pi pi-sitemap',
        routerLink: '/ai-agent-mcrs/workflows',
      },
      {
        label: 'layout.menu.workflowRuns',
        icon: 'pi pi-history',
        routerLink: '/ai-agent-mcrs/workflows/runs',
      },
      {
        label: 'layout.menu.workflowTasks',
        icon: 'pi pi-list-check',
        routerLink: '/ai-agent-mcrs/workflows/tasks',
      },
      {
        label: 'layout.menu.codexSdkChat',
        icon: 'pi pi-comments',
        routerLink: '/codex-sdk/threads',
      },
    ],
  },
  {
    label: 'userTask.nav.title',
    icon: 'pi pi-check-square',
    items: [
      {
        label: 'userTask.nav.title',
        icon: 'pi pi-inbox',
        routerLink: '/tasks',
      },
    ],
  },
  {
    label: 'layout.menu.accountManagement',
    icon: 'pi pi-id-card',
    items: [
      {
        label: 'layout.menu.accountList',
        icon: 'pi pi-users',
        routerLink: '/accounts',
      },
    ],
  },
  {
    label: 'layout.menu.kocManagement',
    icon: 'pi pi-megaphone',
    items: [
      {
        label: 'layout.menu.kocCampaignList',
        icon: 'pi pi-list',
        routerLink: '/koc/campaigns',
      },
    ],
  },
  {
    label: 'quantBacktest.nav.title',
    icon: 'pi pi-chart-line',
    items: [
      {
        label: 'quantBacktest.nav.runs',
        icon: 'pi pi-history',
        routerLink: '/quant-backtest/runs',
      },
      {
        label: 'quantBacktest.nav.strategies',
        icon: 'pi pi-book',
        routerLink: '/quant-backtest/strategies',
      },
      {
        label: 'quantBacktest.nav.candles',
        icon: 'pi pi-database',
        routerLink: '/quant-backtest/candles',
      },
    ],
  },
  {
    label: 'layout.menu.jobService',
    icon: 'pi pi-briefcase',
    items: [
      {
        label: 'layout.menu.jobServiceSecrets',
        icon: 'pi pi-key',
        routerLink: '/job-service/secrets',
      },
      {
        label: 'layout.menu.jobServiceConfigs',
        icon: 'pi pi-cog',
        routerLink: '/job-service/configs',
      },
      {
        label: 'layout.menu.jobManagement',
        icon: 'pi pi-calendar-clock',
        routerLink: '/job-service/jobs',
      },
    ],
  },
];
