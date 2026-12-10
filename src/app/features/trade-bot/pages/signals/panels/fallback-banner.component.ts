import { ChangeDetectionStrategy, Component } from '@angular/core';

/** Báo mất kết nối trực tiếp: dữ liệu đang được làm mới định kỳ. */
@Component({
  selector: 'tb-signals-fallback-banner',
  standalone: false,
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `<app-alert variant="warning" message="tradeBot.signals.fallback"></app-alert>`,
})
export class SignalsFallbackBannerComponent {}
