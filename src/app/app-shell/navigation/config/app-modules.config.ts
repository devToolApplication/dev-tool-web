import type { AppPermission } from '@core/auth/permission.service';
import type { AppIconName } from '@shared/ui/primitives/icon/app-icon.icons';

export interface AppNavItem {
  readonly id: string;
  /** key i18n */
  readonly label: string;
  readonly icon: AppIconName;
  readonly route: string;
  readonly permissions: readonly AppPermission[];
  readonly badgeSource?: string;
  readonly badgeTone?: 'warning' | 'ai';
  /** false: ẩn tới khi màn xong */
  readonly enabled?: boolean;
}

export interface AppNavGroup {
  readonly id: string;
  readonly label: string;
  readonly items: readonly AppNavItem[];
  readonly collapsible: boolean;
}

export interface AppModule {
  readonly id: string;
  readonly label: string;
  readonly icon: AppIconName;
  readonly rootRoute: string;
  readonly groups: readonly AppNavGroup[];
}

const READ: readonly AppPermission[] = ['TRADE_BOT_READ'];
const TOOL_READ: readonly AppPermission[] = ['TOOL_READ'];
const TOOL_VAULT_READ: readonly AppPermission[] = ['TOOL_VAULT_READ'];

const JOB_READ: readonly AppPermission[] = ['JOB_SCHEDULER_READ'];
const NOVEL_READ: readonly AppPermission[] = ['NOVEL_TRANSLATE_READ'];

export const APP_MODULES: readonly AppModule[] = [
  {
    id: 'tradeBot',
    label: 'tradeBot.nav.module',
    icon: 'trend',
    rootRoute: '/trade-bot',
    groups: [
      {
        id: 'pinned',
        label: 'tradeBot.nav.group.pinned',
        collapsible: true,
        items: [
          { id: 'tradeBot.setups', label: 'tradeBot.nav.setups', icon: 'flow', route: '/trade-bot/setups', permissions: READ },
          { id: 'tradeBot.discussions', label: 'tradeBot.nav.discussions', icon: 'bot', route: '/trade-bot/discussions', permissions: READ, badgeSource: 'tradeBot.awaitingThreads', badgeTone: 'warning' },
        ],
      },
      {
        id: 'analysis',
        label: 'tradeBot.nav.group.analysis',
        collapsible: true,
        items: [
          { id: 'tradeBot.chart', label: 'tradeBot.nav.chart', icon: 'chart', route: '/trade-bot/chart', permissions: READ },
          { id: 'tradeBot.signals', label: 'tradeBot.nav.signals', icon: 'signal', route: '/trade-bot/signals', permissions: READ },
          { id: 'tradeBot.compare', label: 'tradeBot.nav.compare', icon: 'compare', route: '/trade-bot/runs/compare', permissions: READ },
        ],
      },
      {
        id: 'research',
        label: 'tradeBot.nav.group.research',
        collapsible: true,
        items: [
          { id: 'tradeBot.experiments', label: 'tradeBot.nav.experiments', icon: 'flask', route: '/trade-bot/experiments', permissions: READ },
          { id: 'tradeBot.rules', label: 'tradeBot.nav.rules', icon: 'book', route: '/trade-bot/rules', permissions: READ },
        ],
      },
      {
        id: 'system',
        label: 'tradeBot.nav.group.system',
        collapsible: true,
        items: [
          { id: 'tradeBot.instruments', label: 'tradeBot.nav.instruments', icon: 'coin', route: '/trade-bot/instruments', permissions: READ },
          { id: 'tradeBot.operations', label: 'tradeBot.nav.operations', icon: 'pulse', route: '/trade-bot/operations', permissions: ['TRADE_BOT_RUNTIME_OPERATE'] },
          { id: 'tradeBot.aiJobs', label: 'tradeBot.nav.aiJobs', icon: 'sparkle', route: '/trade-bot/ai-jobs', permissions: READ, badgeSource: 'tradeBot.runningAiJobs', badgeTone: 'ai' },
        ],
      },
    ],
  },
  {
    id: 'jobScheduler',
    label: 'jobScheduler.nav.module',
    icon: 'clock',
    rootRoute: '/job-scheduler',
    groups: [
      {
        id: 'config',
        label: 'jobScheduler.nav.group.config',
        collapsible: false,
        items: [
          { id: 'jobScheduler.services', label: 'jobScheduler.nav.services', icon: 'flow', route: '/job-scheduler/services', permissions: JOB_READ },
        ],
      },
    ],
  },
  {
    id: 'novelTranslate',
    label: 'novelTranslate.nav.module',
    icon: 'book',
    rootRoute: '/novel-translate',
    groups: [
      {
        id: 'translation',
        label: 'novelTranslate.nav.group.translation',
        collapsible: false,
        items: [
          { id: 'novelTranslate.novels', label: 'novelTranslate.nav.novels', icon: 'book', route: '/novel-translate/novels', permissions: NOVEL_READ },
          { id: 'novelTranslate.sourceSearch', label: 'novelTranslate.sourceSearch.title', icon: 'search', route: '/novel-translate/source-search', permissions: NOVEL_READ },
        ],
      },
    ],
  },
  {
    id: 'toolMcrs',
    label: 'toolMcrs.nav.module',
    icon: 'gear',
    rootRoute: '/tool-mcrs',
    groups: [
      {
        id: 'connection',
        label: 'toolMcrs.nav.group.connection',
        collapsible: false,
        items: [
          {
            id: 'toolMcrs.connection',
            label: 'toolMcrs.nav.connection',
            icon: 'gear',
            route: '/tool-mcrs/connection',
            permissions: TOOL_READ,
          },
          {
            id: 'toolMcrs.tokenAudit',
            label: 'toolMcrs.nav.tokenAudit',
            icon: 'clock',
            route: '/tool-mcrs/token-audit',
            permissions: TOOL_READ,
            enabled: false,
          },
        ],
      },
      {
        id: 'vault',
        label: 'toolMcrs.nav.group.vault',
        collapsible: false,
        items: [
          {
            id: 'toolMcrs.credentials',
            label: 'toolMcrs.nav.credentials',
            icon: 'gear',
            route: '/tool-mcrs/credentials',
            permissions: TOOL_VAULT_READ,
          },
        ],
      },
    ],
  },
];

export function allNavItems(modules: readonly AppModule[] = APP_MODULES): readonly AppNavItem[] {
  return modules.flatMap((m) => m.groups.flatMap((g) => g.items));
}
