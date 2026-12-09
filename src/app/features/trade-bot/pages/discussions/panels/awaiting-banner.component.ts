import { ChangeDetectionStrategy, Component, input } from '@angular/core';

/** Băng "Có N luồng chờ AI" kèm nút gửi tất cả. Ẩn khi không có luồng nào chờ. */
@Component({
  selector: 'tb-awaiting-banner',
  standalone: false,
  changeDetection: ChangeDetectionStrategy.OnPush,
  styles: `
    :host { display: block; }
    .banner { display: flex; flex-wrap: wrap; align-items: center; justify-content: space-between; gap: 0.75rem; padding: 0.75rem 1rem; border: 1px solid var(--app-ai-border); border-radius: var(--app-radius-lg, 12px); background: var(--app-ai-bg); color: var(--app-ai-text); }
    .txt { margin: 0; font-size: 0.875rem; font-weight: 500; }
    .num { font-variant-numeric: tabular-nums; font-weight: 700; }
  `,
  template: `
    @if (count() > 0 && canOperate()) {
      <div class="banner" role="status">
        <p class="txt"><span class="num">{{ count() }}</span> {{ 'tradeBot.discussions.awaitingBanner' | translateContent }}</p>
        <tb-ai-job-button type="REPLY_THREADS" [target]="{ scope: 'ALL_AWAITING' }" labelKey="tradeBot.thread.sendAll" [showStopInline]="true"></tb-ai-job-button>
      </div>
    } @else if (count() > 0) {
      <div class="banner" role="status"><p class="txt"><span class="num">{{ count() }}</span> {{ 'tradeBot.discussions.awaitingBanner' | translateContent }}</p></div>
    }
  `,
})
export class AwaitingBannerComponent {
  readonly count = input(0);
  readonly canOperate = input(false);
}
