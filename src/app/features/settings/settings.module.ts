import { CommonModule } from '@angular/common';
import { NgModule } from '@angular/core';
import { RouterModule } from '@angular/router';
import { SharedModule } from '@shared/shared.module';
import { SettingsPage } from './pages/settings/settings.page';
import { LanguageSettingComponent } from './pages/settings/panels/language-setting.component';
import { ThemeSettingComponent } from './pages/settings/panels/theme-setting.component';
import { settingsRoutes } from './settings.routes';

// Tiền tố selector của feature: st-
@NgModule({
  declarations: [SettingsPage, LanguageSettingComponent, ThemeSettingComponent],
  imports: [CommonModule, SharedModule, RouterModule.forChild(settingsRoutes)],
})
export class SettingsModule {}
