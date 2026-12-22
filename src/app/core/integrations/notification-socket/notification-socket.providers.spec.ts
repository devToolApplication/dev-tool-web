import { TestBed } from '@angular/core/testing';

import { KeycloakService } from '../../auth/keycloak.service';
import { NOTIFICATION_SOCKET, WEB_SOCKET_FACTORY } from './notification-socket';
import { provideNotificationSocket } from './notification-socket.providers';

describe('provideNotificationSocket', () => {
  it('nối tới WebSocket của tool-mcrs bằng token Keycloak', () => {
    const urls: string[] = [];
    TestBed.configureTestingModule({
      providers: [
        ...provideNotificationSocket(),
        { provide: KeycloakService, useValue: { token: 't', refreshToken: () => Promise.resolve() } },
        {
          provide: WEB_SOCKET_FACTORY,
          useValue: (url: string) => {
            urls.push(url);
            return { close: () => undefined, send: () => undefined };
          },
        },
      ],
    });
    const socket = TestBed.inject(NOTIFICATION_SOCKET);
    socket.start();
    expect(urls).toHaveLength(1);
    expect(urls[0]).toMatch(/^wss?:\/\/.+\/tool-mcrs\/v1\/ws$/);
    socket.stop();
  });
});
