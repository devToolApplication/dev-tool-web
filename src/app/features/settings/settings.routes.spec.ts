import { describe, expect, it } from 'vitest';
import { SETTINGS_ROUTES, SETTINGS_ROUTE_PATH } from './settings.constants';
import { SettingsPage } from './pages/settings/settings.page';
import { settingsRoutes } from './settings.routes';

describe('settingsRoutes', () => {
  it('có đúng một route gốc dẫn tới SettingsPage, đặt tiêu đề layout.settings', () => {
    expect(settingsRoutes).toHaveLength(1);
    expect(settingsRoutes[0].path).toBe('');
    expect(settingsRoutes[0].component).toBe(SettingsPage);
    expect(settingsRoutes[0].data?.['title']).toBe('layout.settings');
  });

  it('SETTINGS_ROUTES.root khớp path của feature', () => {
    expect(SETTINGS_ROUTES.root).toBe(`/${SETTINGS_ROUTE_PATH}`);
  });
});
