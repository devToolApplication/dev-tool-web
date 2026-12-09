import { CommonModule } from '@angular/common';
import { NgModule } from '@angular/core';
import { RouterModule } from '@angular/router';
import { SharedModule } from '@shared/shared.module';
import { TbComingSoonPage } from './pages/placeholder/coming-soon.page';
import { AiJobButtonComponent } from './components/ai-job/ai-job-button.component';
import { AiJobPopoverComponent } from './components/ai-job/ai-job-popover.component';
import { AiJobStatusChipComponent } from './components/ai-job/ai-job-status-chip.component';
import { tradeBotRoutes } from './trade-bot.routes';

// Selector prefix của feature: `tb-` (xem TRADE_BOT_SELECTOR_PREFIX).
@NgModule({
  declarations: [TbComingSoonPage, AiJobButtonComponent, AiJobPopoverComponent, AiJobStatusChipComponent],
  imports: [CommonModule, SharedModule, RouterModule.forChild(tradeBotRoutes)],
})
export class TradeBotModule {}
