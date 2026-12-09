import { ChangeDetectionStrategy, Component } from '@angular/core';

@Component({
  selector: 'tb-review-shortcuts-hint',
  standalone: false,
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <p class="hint">
      <app-kbd [keys]="['J', 'K']"></app-kbd> {{ 'tradeBot.review.keyMove' | translateContent }}
      · <app-kbd [keys]="['C']"></app-kbd> {{ 'tradeBot.review.keyComment' | translateContent }}
      · <app-kbd [keys]="['Esc']"></app-kbd> {{ 'tradeBot.review.keyClear' | translateContent }}
      — {{ 'tradeBot.review.linkedHint' | translateContent }}
    </p>
  `,
  styles: `
    :host { display: none; }
    @media (min-width: 768px) { :host { display: block; } }
    .hint { margin: 0; font-size: 12px; color: var(--app-text-muted); }
  `,
})
export class ReviewShortcutsHintComponent {}
