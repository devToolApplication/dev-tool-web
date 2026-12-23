import { ChangeDetectionStrategy, Component, input } from '@angular/core';

/** Nút AI so sánh và bảng so sánh số liệu BE dựng sẵn (không phải do AI viết nên không dùng màu tím). */
@Component({
  selector: 'tb-compare-ai',
  standalone: false,
  changeDetection: ChangeDetectionStrategy.OnPush,
  styles: `
    :host { display: block; min-width: 0; }
    .card { padding: 16px; border: 1px solid var(--app-border); border-radius: 12px; background: var(--app-surface); display: grid; gap: 12px; }
    .sum { padding: 12px 14px; border-radius: 10px; border: 1px solid var(--app-border); display: grid; gap: 6px; min-width: 0; }
    .sum__title { margin: 0; font-size: 0.875rem; }
    .hint { margin: 0; font-size: 0.8125rem; color: var(--app-text-muted); }
  `,
  template: `
    <section class="card" [attr.aria-label]="'tradeBot.compare.ai' | translateContent">
      <tb-ai-job-button type="COMPARE_RUNS" [target]="{ runA: runA(), runB: runB() }" labelKey="tradeBot.compare.aiButton"></tb-ai-job-button>
      @if (markdown(); as md) {
        <div class="sum">
          <h3 class="sum__title">{{ 'tradeBot.compare.summary' | translateContent }}</h3>
          <tb-md-text [source]="md"></tb-md-text>
        </div>
      } @else {
        <p class="hint">{{ 'tradeBot.compare.aiHint' | translateContent }}</p>
      }
    </section>
  `,
})
export class CompareAiComponent {
  readonly runA = input.required<string>();
  readonly runB = input.required<string>();
  readonly markdown = input<string | null>(null);
}
