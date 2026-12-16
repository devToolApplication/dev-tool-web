import { CommonModule } from '@angular/common';
import { NgModule } from '@angular/core';
import { RouterModule } from '@angular/router';
import { SharedModule } from '@shared/shared.module';
import { TokenBoxComponent } from './components/token/token-box.component';
import { TokenClientCardComponent } from './components/token/token-client-card.component';
import { ConnectionPage } from './pages/connection/connection.page';
import { toolMcrsRoutes } from './tool-mcrs.routes';

// Selector prefix of this feature: `tm-`.

@NgModule({
  declarations: [ConnectionPage, TokenClientCardComponent, TokenBoxComponent],
  imports: [CommonModule, SharedModule, RouterModule.forChild(toolMcrsRoutes)],
})
export class ToolMcrsModule {}
