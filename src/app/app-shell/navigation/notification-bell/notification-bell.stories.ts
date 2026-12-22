import { signal } from '@angular/core';
import { applicationConfig, moduleMetadata } from '@storybook/angular-vite';
import type { Meta, StoryObj } from '@storybook/angular-vite';

import { NOTIFICATION_SOCKET } from '@core/integrations/notification-socket/notification-socket';
import type { SocketStatus } from '@core/integrations/notification-socket/notification-socket';
import { NotificationStore } from '@core/notifications/notification.store';
import { AppShellModule } from '../../app-shell.module';
import { NotificationBellComponent } from './notification-bell.component';

function fake(unread: number, status: SocketStatus) {
  const noop = () => undefined;
  return applicationConfig({
    providers: [
      {
        provide: NotificationStore,
        useValue: {
          unreadCount: signal(unread),
          items: signal([]),
          isLoading: signal(false),
          error: signal(null),
          hasMore: signal(false),
          start: noop,
          loadFirstPage: noop,
          loadMore: noop,
          markRead: noop,
          markAllRead: noop,
        },
      },
      { provide: NOTIFICATION_SOCKET, useValue: { status: signal(status) } },
    ],
  });
}

const meta: Meta<NotificationBellComponent> = {
  title: 'App shell/NotificationBell',
  component: NotificationBellComponent,
  decorators: [moduleMetadata({ imports: [AppShellModule] })],
};
export default meta;
type Story = StoryObj<NotificationBellComponent>;

export const NoUnread: Story = { decorators: [fake(0, 'connected')] };
export const Unread: Story = { decorators: [fake(3, 'connected')] };
export const Many: Story = { decorators: [fake(120, 'connected')] };
export const Offline: Story = { decorators: [fake(1, 'disconnected')] };
