import { CommonModule } from '@angular/common';
import { NgModule } from '@angular/core';
import { ReactiveFormsModule } from '@angular/forms';
import { RouterModule } from '@angular/router';
import { SharedModule } from '@shared/shared.module';
import { TokenBoxComponent } from './components/token/token-box.component';
import { TokenClientCardComponent } from './components/token/token-client-card.component';
import { CredentialDetailDrawerComponent } from './components/credential/credential-detail-drawer.component';
import { CredentialFormDrawerComponent } from './components/credential/credential-form-drawer.component';
import { ConnectionPage } from './pages/connection/connection.page';
import { MachinesPage } from './pages/machines/machines.page';
import { CredentialsPage } from './pages/credentials/credentials.page';
import { TtsProfilesPage } from './pages/tts-profiles/tts-profiles.page';
import { TtsProfileFormDrawerComponent } from './components/tts-profile/tts-profile-form-drawer.component';
import { toolMcrsRoutes } from './tool-mcrs.routes';

// Selector prefix of this feature: `tm-`.

@NgModule({
  declarations: [
    ConnectionPage,
    CredentialsPage,
    MachinesPage,
    TtsProfilesPage,
    TtsProfileFormDrawerComponent,
    TokenClientCardComponent,
    TokenBoxComponent,
    CredentialDetailDrawerComponent,
    CredentialFormDrawerComponent,
  ],
  imports: [CommonModule, ReactiveFormsModule, SharedModule, RouterModule.forChild(toolMcrsRoutes)],
})
export class ToolMcrsModule {}
