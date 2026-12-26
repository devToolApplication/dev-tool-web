import { Injectable, signal } from '@angular/core';
import commonTranslations from '../i18n/common/common.i18n.json';
import errorsTranslations from '../i18n/features/errors.i18n.json';
import layoutTranslations from '../i18n/features/layout.i18n.json';
import jobSchedulerTranslations from '../i18n/features/job-scheduler.i18n.json';
import settingsTranslations from '../i18n/features/settings.i18n.json';
import tradeBotTranslations from '../i18n/features/trade-bot.i18n.json';
import toolMcrsTranslations from '../i18n/features/tool-mcrs.i18n.json';
import fileTranslations from '../i18n/features/file.i18n.json';
import notificationTranslations from '../i18n/features/notification.i18n.json';
import novelTranslateTranslations from '../i18n/features/novel-translate.i18n.json';
import workflowTranslations from '../i18n/features/workflow.i18n.json';
import aiAgentTranslations from '../i18n/features/ai-agent.i18n.json';

export type AppLanguage = 'vi' | 'en';
type TranslationMap = Record<AppLanguage, Record<string, string>>;

const STORAGE_KEY = 'app-language';

const TRANSLATIONS: TranslationMap = {
  vi: {
    ...commonTranslations.vi,
    ...layoutTranslations.vi,
    ...settingsTranslations.vi,
    ...jobSchedulerTranslations.vi,
    ...tradeBotTranslations.vi,
    ...toolMcrsTranslations.vi,
    ...fileTranslations.vi,
    ...novelTranslateTranslations.vi,
    ...workflowTranslations.vi,
    ...aiAgentTranslations.vi,
    ...notificationTranslations.vi,
    ...errorsTranslations.vi,
  },
  en: {
    ...commonTranslations.en,
    ...layoutTranslations.en,
    ...settingsTranslations.en,
    ...jobSchedulerTranslations.en,
    ...tradeBotTranslations.en,
    ...toolMcrsTranslations.en,
    ...fileTranslations.en,
    ...novelTranslateTranslations.en,
    ...workflowTranslations.en,
    ...aiAgentTranslations.en,
    ...notificationTranslations.en,
    ...errorsTranslations.en,
  },
};

export const APP_LANGUAGES: readonly AppLanguage[] = ['vi', 'en'];

function readSavedLanguage(): AppLanguage {
  const saved = localStorage.getItem(STORAGE_KEY);
  return APP_LANGUAGES.find((l) => l === saved) ?? 'vi';
}

@Injectable({ providedIn: 'root' })
export class I18nService {
  readonly language = signal<AppLanguage>(readSavedLanguage());

  constructor() {
    document.documentElement.lang = this.language();
  }

  setLanguage(language: AppLanguage): void {
    this.language.set(language);
    document.documentElement.lang = language;
    localStorage.setItem(STORAGE_KEY, language);
  }

  t(key: unknown): string {
    if (typeof key !== 'string' || !key.trim()) {
      return '';
    }

    return TRANSLATIONS[this.language()][key] ?? key;
  }
}
