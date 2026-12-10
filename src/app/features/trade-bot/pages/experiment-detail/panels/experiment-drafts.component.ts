import { ChangeDetectionStrategy, Component, input } from '@angular/core';
import { TRADE_BOT_ROUTES } from '../../../trade-bot.constants';
import type { DraftSetupRef } from '../../../models/experiment/experiment.model';

/** Setup nháp tạo trong phiên, link sang chi tiết setup. */
@Component({
  selector: 'tb-experiment-drafts',
  standalone: false,
  changeDetection: ChangeDetectionStrategy.OnPush,
  styles: `
    :host { display: block; min-width: 0; }
    .card { padding: 16px; border: 1px solid var(--app-border); border-radius: 12px; background: var(--app-surface); display: grid; gap: 10px; min-width: 0; }
    h3 { margin: 0; font-size: 1rem; }
    ul { margin: 0; padding: 0; list-style: none; display: grid; gap: 6px; }
    a { font-family: ui-monospace, monospace; font-size: 0.875rem; color: var(--app-link); text-decoration: underline; }
    .empty { margin: 0; font-size: 0.8125rem; color: var(--app-text-muted); }
  `,
  template: `
    <section class="card">
      <h3>{{ 'tradeBot.experiments.drafts' | translateContent }}</h3>
      @if (drafts().length === 0) {
        <p class="empty">{{ 'tradeBot.experiments.draftsEmpty' | translateContent }}</p>
      } @else {
        <ul>
          @for (d of drafts(); track d.code + d.version) {
            <li><a [routerLink]="link(d.code)">{{ d.code }}@v{{ d.version }}</a></li>
          }
        </ul>
      }
    </section>
  `,
})
export class ExperimentDraftsComponent {
  readonly drafts = input.required<readonly DraftSetupRef[]>();
  protected link(code: string): string {
    return TRADE_BOT_ROUTES.setup(code);
  }
}
