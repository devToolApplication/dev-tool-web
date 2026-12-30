import { APP_INITIALIZER, NgModule, provideBrowserGlobalErrorListeners } from '@angular/core';
import { RouteReuseStrategy } from '@angular/router';
import { BrowserModule } from '@angular/platform-browser';

import { AppRoutingModule } from './app-routing/app-routing.module';
import { AppComponent } from './app-shell/app.component';
import { AppShellModule } from './app-shell/app-shell.module';
import { HTTP_INTERCEPTORS, HttpClientModule } from '@angular/common/http';
import { SharedModule } from './shared/shared.module';
import { AuthInterceptor } from './core/http/auth.interceptor';
import { KeycloakService } from './core/auth/keycloak.service';
import { provideNotificationSocket } from './core/integrations/notification-socket/notification-socket.providers';
import { provideTradeBotBackend } from './features/trade-bot/testing/trade-bot-mock.providers';
import { RecreateOnParamReuseStrategy } from './app-routing/recreate-on-param-reuse.strategy';

export function initializeKeycloak(keycloak: KeycloakService) {
  return () => keycloak.init();
}

@NgModule({
  declarations: [AppComponent],
  imports: [BrowserModule, HttpClientModule, AppRoutingModule, AppShellModule, SharedModule],
  providers: [
    provideBrowserGlobalErrorListeners(),
    {
      provide: APP_INITIALIZER,
      useFactory: initializeKeycloak,
      multi: true,
      deps: [KeycloakService],
    },
    {
      provide: HTTP_INTERCEPTORS,
      useClass: AuthInterceptor,
      multi: true,
    },
    ...provideTradeBotBackend(),
    ...provideNotificationSocket(),
    { provide: RouteReuseStrategy, useClass: RecreateOnParamReuseStrategy },
  ],
  bootstrap: [AppComponent],
})
export class AppModule {}
