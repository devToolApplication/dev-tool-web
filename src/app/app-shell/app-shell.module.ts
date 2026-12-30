import { CommonModule } from '@angular/common';
import { NgModule } from '@angular/core';
import { RouterModule } from '@angular/router';
import { SharedModule } from '@shared/shared.module';
import { BaseLayoutComponent } from './layouts/base/base.layout';
import { PageComponent } from './layouts/page/page.component';
import { HeaderComponent } from './navigation/header/header.component';
import { SideNavComponent } from './navigation/side-nav/side-nav.component';
import { NavGroupsComponent } from './navigation/nav-groups/nav-groups.component';
import { MobileNavComponent } from './navigation/mobile-nav/mobile-nav.component';
import { ThemeSwitchComponent } from './navigation/theme-switch/theme-switch.component';
import { NotificationBellComponent } from './navigation/notification-bell/notification-bell.component';
import { ActionItemListComponent } from './navigation/notification-bell/action-item-list.component';
import { NotificationHistoryComponent } from './navigation/notification-bell/notification-history.component';

const APP_SHELL_COMPONENTS = [
  BaseLayoutComponent,
  PageComponent,
  HeaderComponent,
  SideNavComponent,
  NavGroupsComponent,
  MobileNavComponent,
  ThemeSwitchComponent,
  NotificationBellComponent,
  ActionItemListComponent,
  NotificationHistoryComponent,
];

@NgModule({
  declarations: APP_SHELL_COMPONENTS,
  imports: [CommonModule, RouterModule, SharedModule],
  exports: APP_SHELL_COMPONENTS,
})
export class AppShellModule {}
