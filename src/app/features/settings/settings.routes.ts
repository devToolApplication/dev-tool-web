import type { Routes } from '@angular/router';
import { SettingsPage } from './pages/settings/settings.page';

export const SETTINGS_ROUTE_PATH = 'settings';

export const settingsRoutes: Routes = [{ path: '', component: SettingsPage, data: { title: 'layout.settings' } }];
