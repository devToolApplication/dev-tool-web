import { ChangeDetectionStrategy, Component, OnInit, computed, inject } from '@angular/core';
import { PermissionService } from '@core/auth/permission.service';
import { I18nService } from '@core/i18n/i18n.service';
import { ConnectionStore } from '../../stores/connection.store';
import { TokenSessionStore } from '../../stores/token-session.store';
import type { TokenBoxActionRequest } from '../../components/token/token-box.component';
import {
  buildTokenErrorTableConfig,
  toOverallStatus,
  toTokenClientCardVm,
  toTokenClientConfigItems,
  toTokenErrorRows,
} from './connection.vm';

@Component({
  selector: 'tm-connection-page',
  standalone: false,
  changeDetection: ChangeDetectionStrategy.OnPush,
  providers: [ConnectionStore, TokenSessionStore],
  templateUrl: './connection.page.html',
  styleUrl: './connection.page.css',
})
export class ConnectionPage implements OnInit {
  protected readonly store = inject(ConnectionStore);
  protected readonly tokenSession = inject(TokenSessionStore);
  private readonly permissions = inject(PermissionService);
  private readonly i18n = inject(I18nService);

  protected readonly canViewTokens = computed(() => this.permissions.has('TOOL_TOKEN_READ'));
  protected readonly overallStatus = computed(() => toOverallStatus(this.store.clients()));
  protected readonly clientCards = computed(() => {
    const state = this.tokenSession.busy();
    const tokens = this.tokenSession.tokens();
    const errors = this.tokenSession.errors();
    const now = this.store.now();
    const language = this.i18n.language();
    const canViewTokens = this.canViewTokens();
    return this.store.clients().map((client) =>
      toTokenClientCardVm(
        client,
        canViewTokens ? tokens[client.clientId] : undefined,
        canViewTokens ? state[client.clientId] : undefined,
        canViewTokens ? errors[client.clientId] : undefined,
        now,
        language,
      ),
    );
  });
  protected readonly configItems = computed(() => {
    const config = this.store.config();
    return config ? toTokenClientConfigItems(config) : [];
  });
  protected readonly errorRows = computed(() =>
    toTokenErrorRows(this.store.errors(), this.i18n.language()),
  );
  protected readonly errorTableConfig = computed(() =>
    buildTokenErrorTableConfig(this.i18n.language()),
  );

  ngOnInit(): void {
    this.store.loadAll();
  }

  protected onTokenAction(request: TokenBoxActionRequest): void {
    switch (request.action) {
      case 'reveal':
        this.tokenSession.revealToken(request.clientId);
        break;
      case 'hide':
        this.tokenSession.hideToken(request.clientId);
        break;
      case 'copy':
        this.tokenSession.copyToken(request.clientId);
        break;
      case 'refresh':
        this.tokenSession.refreshToken(request.clientId);
        break;
    }
  }
}
