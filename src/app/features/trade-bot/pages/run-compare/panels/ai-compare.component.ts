import { ChangeDetectionStrategy, Component, input } from '@angular/core';

/** Nút AI so sánh và khối "✦ Nhận xét so sánh của AI" (tím chỉ dành cho AI). */
@Component({
  selector: 'tb-compare-ai',
  standalone: false,
  changeDetection: ChangeDetectionStrategy.OnPush,
  styles: `
    :host { display: block; min-width: 0; }
    .card { padding: 16px; border: 1px solid var(--app-border); border-radius: 12px; background: var(--app-surface); display: grid; gap: 12px; }
    .ai { padding: 12px 14px; border-radius: 10px; border: 1px solid var(--app-ai-border); background: var(--app-ai-bg); display: grid; gap: 6px; }
    .ai h4 { margin: 0; font-size: 0.875rem; color: var(--app-ai-text); }
    .hint { margin: 0; font-size: 0.8125rem; color: var(--app-text-muted); }
  `,
  template: `
    <section class="card" [attr.aria-label]="'tradeBot.compare.ai' | translateContent">
      <tb-ai-job-button type="COMPARE_RUNS" [target]="{ runA: runA(), runB: runB() }" labelKey="tradeBot.compare.aiButton"></tb-ai-job-button>
      @if (markdown(); as md) {
        <div class="ai">
          <h4>✦ {{ 'tradeBot.compare.aiNote' | translateContent }}</h4>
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
