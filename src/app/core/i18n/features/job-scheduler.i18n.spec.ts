import { describe, expect, it } from 'vitest';
import translations from './job-scheduler.i18n.json';

describe('job-scheduler i18n', () => {
  it('vi và en cùng tập key', () => {
    expect(Object.keys(translations.vi).sort()).toEqual(Object.keys(translations.en).sort());
  });

  it('có nhãn module và mục menu Danh mục service', () => {
    for (const k of ['jobScheduler.nav.module', 'jobScheduler.nav.group.config', 'jobScheduler.nav.services']) {
      expect(translations.vi).toHaveProperty(k);
      expect(translations.en).toHaveProperty(k);
    }
  });

  it('mọi key đều bắt đầu bằng jobScheduler.', () => {
    for (const k of Object.keys(translations.vi)) expect(k.startsWith('jobScheduler.')).toBe(true);
  });
});
