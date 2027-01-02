import { CommonModule } from '@angular/common';
import { NgModule } from '@angular/core';
import { RouterModule } from '@angular/router';
import { FormsModule } from '@angular/forms';
import { SharedModule } from '@shared/shared.module';
import { aiAgentRoutes } from './ai-agent.routes';
import { ProviderAccountsPage } from './pages/provider-accounts/provider-accounts.page';
import { LoginDialogComponent } from './pages/provider-accounts/panels/login-dialog/login-dialog.component';
import { ApiKeyDialogComponent } from './pages/provider-accounts/panels/api-key-dialog/api-key-dialog.component';
import { AccountDrawerComponent } from './pages/provider-accounts/panels/account-drawer/account-drawer.component';
import { ProviderAccountsStore } from './stores/provider-accounts.store';
import { AccountLoginStore } from './stores/account-login.store';
import { VaultLinkStore } from './stores/vault-link.store';
import { VaultFieldsComponent } from './pages/provider-accounts/panels/vault-fields/vault-fields.component';
import { TokenUsagePage } from './pages/token-usage/token-usage.page';
import { TokenSummaryComponent } from './pages/token-usage/panels/token-summary/token-summary.component';
import { ModelUsageComponent } from './pages/token-usage/panels/model-usage/model-usage.component';
import { FlowUsageComponent } from './pages/token-usage/panels/flow-usage/flow-usage.component';
import { TokenUsageStore } from './stores/token-usage.store';

@NgModule({ declarations: [ProviderAccountsPage, LoginDialogComponent, VaultFieldsComponent, ApiKeyDialogComponent, AccountDrawerComponent, TokenUsagePage, TokenSummaryComponent, ModelUsageComponent, FlowUsageComponent], imports: [CommonModule, FormsModule, SharedModule, RouterModule.forChild(aiAgentRoutes)], providers: [ProviderAccountsStore, AccountLoginStore, VaultLinkStore, TokenUsageStore] })
export class AiAgentModule {}
