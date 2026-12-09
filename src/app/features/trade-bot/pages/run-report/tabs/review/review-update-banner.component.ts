import { ChangeDetectionStrategy, Component, input, output } from '@angular/core';
import type { ReviewChangeCounts } from './review-tab.vm';

@Component({
  selector: 'tb-review-update-banner',
  standalone: false,
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <div class="banner" role="status">
      <p class="banner__text">
        ✦ {{ 'tradeBot.review.updated' | translateContent }}
        · {{ counts().added }} {{ 'tradeBot.review.countNew' | translateContent }}
        · {{ counts().edited }} {{ 'tradeBot.review.countEdited' | translateContent }}
        · {{ counts().unchanged }} {{ 'tradeBot.review.countUnchanged' | translateContent }}
      </p>
      <app-button variant="ghost" size="sm" label="tradeBot.review.viewTriggers" (buttonClick)="viewTriggers.emit()"></app-button>
    </div>
  `,
  styles: `
    .banner { display: flex; flex-wrap: wrap; align-items: center; justify-content: space-between; gap: 8px; padding: 10px 14px; border-radius: 10px; border: 1px solid var(--app-ai-border, var(--app-border)); background: var(--app-ai-bg, var(--app-surface-subtle, transparent)); }
    .banner__text { margin: 0; font-size: 13px; }
  `,
})
export class ReviewUpdateBannerComponent {
  readonly counts = input.required<ReviewChangeCounts>();
  readonly viewTriggers = output<void>();
}
