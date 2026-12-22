import { inject } from '@angular/core';
import type { Provider } from '@angular/core';

import { environment } from '../../../../enviroment/environment';
import { KeycloakService } from '../../auth/keycloak.service';
import { BrowserNotificationSocket } from './browser-notification-socket';
import { NOTIFICATION_SOCKET, WEB_SOCKET_FACTORY } from './notification-socket';

export function provideNotificationSocket(): Provider[] {
  return [
    { provide: WEB_SOCKET_FACTORY, useValue: (url: string) => new WebSocket(url) },
    {
      provide: NOTIFICATION_SOCKET,
      useFactory: () => {
        const keycloak = inject(KeycloakService);
        return new BrowserNotificationSocket(
          environment.ws.toolMcrsWs,
          () => keycloak.token,
          () => keycloak.refreshToken(),
          inject(WEB_SOCKET_FACTORY),
        );
      },
    },
  ];
}
