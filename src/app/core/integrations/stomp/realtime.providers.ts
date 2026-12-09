import { inject } from '@angular/core';
import type { Provider } from '@angular/core';
import { environment } from '../../../../enviroment/environment';
import { KeycloakService } from '../../auth/keycloak.service';
import { TRADE_BOT_REALTIME, STOMP_CLIENT_FACTORY } from './realtime-client';
import { StompRealtimeClient, defaultStompClientFactory } from './stomp-realtime-client';

export function provideTradeBotRealtime(): Provider[] {
  return [
    { provide: STOMP_CLIENT_FACTORY, useValue: defaultStompClientFactory },
    {
      provide: TRADE_BOT_REALTIME,
      useFactory: () => {
        const keycloak = inject(KeycloakService);
        return new StompRealtimeClient(environment.ws.tradeBotWs, () => keycloak.token, inject(STOMP_CLIENT_FACTORY));
      },
    },
  ];
}
