import { readdirSync, readFileSync } from 'node:fs';
import { relative, resolve } from 'node:path';
import { describe, expect, it } from 'vitest';

const featureRoot = resolve(process.cwd(), 'src/app/features');

const ALLOW: { dateTime: readonly string[]; breadcrumb: readonly string[]; rowActions: readonly string[] } = {
  dateTime: [
    'src/app/features/file/pages/files/files.vm.ts',
    'src/app/features/job-scheduler/pages/job-configs/dialogs/job-runs-drawer.component.ts',
    'src/app/features/job-scheduler/pages/job-configs/job-configs.page.html',
    'src/app/features/tool-mcrs/pages/connection/connection.vm.ts',
    'src/app/features/tool-mcrs/pages/credentials/credentials.vm.ts',
    'src/app/features/trade-bot/pages/ai-job-detail/panels/call-log.component.ts',
    'src/app/features/trade-bot/pages/experiments-list/experiments-list.vm.ts',
    'src/app/features/trade-bot/pages/setup-detail/tabs/notes-tab.component.html',
  ],
  breadcrumb: [
    'src/app/features/file/pages/files/files.page.html',
    'src/app/features/file/pages/secrets/secrets.page.html',
    'src/app/features/file/pages/storages/storages.page.html',
    'src/app/features/job-scheduler/pages/job-configs/job-configs.page.html',
    'src/app/features/job-scheduler/pages/service-targets/service-targets.page.html',
    'src/app/features/settings/pages/settings/settings.page.html',
    'src/app/features/tool-mcrs/pages/credentials/credentials.page.html',
    'src/app/features/tool-mcrs/pages/machines/machines.page.html',
    'src/app/features/tool-mcrs/pages/tts-profiles/tts-profiles.page.html',
    'src/app/features/trade-bot/pages/rules/rules.page.html',
  ],
  rowActions: [
    'src/app/features/file/pages/files/files.page.html',
    'src/app/features/file/pages/secrets/secrets.page.html',
    'src/app/features/file/pages/storages/storages.page.html',
    'src/app/features/job-scheduler/pages/job-configs/job-configs.page.html',
    'src/app/features/job-scheduler/pages/service-targets/service-targets.page.html',
    'src/app/features/novel-translate/components/glossary-tab/glossary-tab.component.html',
    'src/app/features/tool-mcrs/pages/machines/machines.page.html',
    'src/app/features/tool-mcrs/pages/tts-profiles/tts-profiles.page.html',
    'src/app/features/trade-bot/pages/instruments/instruments.page.html',
    'src/app/features/trade-bot/pages/operations/panels/ops-backtest-queue.component.ts',
    'src/app/features/trade-bot/pages/run-report/tabs/loss-analysis-tab.component.ts',
  ],
} as const;

const dateTimePattern = /\|\s*date\b|toLocale(Date|Time)String|Intl\.DateTimeFormat|formatDate\b[^;]*from '@angular\/common'|function formatDate|At\??\.slice\(/;
const breadcrumbPattern = /\[breadcrumb\]/;
const rowActionsPattern = /appTableCell=["']actions["']/;
const menuScreens = [
  'setups-list', 'discussions', 'signals', 'experiments-list', 'rules', 'chart', 'ai-jobs-list', 'instruments', 'operations',
  'job-configs', 'service-targets', 'novel-list', 'source-search', 'files', 'storages', 'secrets', 'connection', 'machines',
  'tts-profiles', 'credentials', 'settings',
];

function featureFiles(directory: string): string[] {
  return readdirSync(directory, { withFileTypes: true }).flatMap((entry) => {
    const file = resolve(directory, entry.name);
    if (entry.isDirectory()) {
      return entry.name === 'testing' ? [] : featureFiles(file);
    }
    return /\.(ts|html)$/.test(entry.name) && !entry.name.endsWith('.spec.ts') ? [file] : [];
  });
}

function violations(pattern: RegExp, allowedScreens = false, htmlOnly = false): string[] {
  return featureFiles(featureRoot)
    .filter((file) => {
      const path = relative(process.cwd(), file).split(/[\\/]/).join('/');
      if (allowedScreens && !menuScreens.some((screen) => path.includes(`/${screen}/`))) return false;
      if (htmlOnly && !path.endsWith('.html')) return false;
      return pattern.test(readFileSync(file, 'utf8'));
    })
    .map((file) => relative(process.cwd(), file).split(/[\\/]/).join('/'))
    .sort();
}

describe('UI consistency guards', () => {
  it('mọi file vi phạm ngày giờ đều nằm trong ALLOW', () => {
    expect(violations(dateTimePattern).filter((file) => !ALLOW.dateTime.includes(file))).toEqual([]);
  });

  it('mọi file trong ALLOW ngày giờ vẫn còn vi phạm', () => {
    const found = violations(dateTimePattern);
    expect(ALLOW.dateTime.filter((file) => !found.includes(file))).toEqual([]);
  });

  it('mọi file vi phạm breadcrumb màn menu đều nằm trong ALLOW', () => {
    expect(violations(breadcrumbPattern, true, true).filter((file) => !ALLOW.breadcrumb.includes(file))).toEqual([]);
  });

  it('mọi file trong ALLOW breadcrumb vẫn còn vi phạm', () => {
    const found = violations(breadcrumbPattern, true, true);
    expect(ALLOW.breadcrumb.filter((file) => !found.includes(file))).toEqual([]);
  });

  it('mọi file tự vẽ cột nút đều nằm trong ALLOW', () => {
    expect(violations(rowActionsPattern).filter((file) => !ALLOW.rowActions.includes(file))).toEqual([]);
  });

  it('mọi file trong ALLOW cột nút vẫn còn vi phạm', () => {
    const found = violations(rowActionsPattern);
    expect(ALLOW.rowActions.filter((file) => !found.includes(file))).toEqual([]);
  });
});
