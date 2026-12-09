import { ChangeDetectionStrategy, Component, input, output } from '@angular/core';
import type { Evidence } from '../../models/review/review.model';
import type { EvidenceTarget } from '../../utils/evidence-navigation';

interface Point {
  readonly text: string;
  readonly evidence: readonly Evidence[];
}

@Component({
  selector: 'tb-ai-assessment',
  standalone: false,
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <div class="as">
      <section class="as__col as__col--ok">
        <h4 class="as__h">{{ 'tradeBot.assessment.supporting' | translateContent }}</h4>
        <ul class="as__ul">
          @for (p of supporting(); track $index) {
            <li>
              <tb-md-text [source]="p.text"></tb-md-text>
              <span class="as__ev">
                @for (e of p.evidence; track $index) {
                  <tb-evidence-chip [evidence]="e" [runId]="runId()" (navigate)="navigate.emit($event)"></tb-evidence-chip>
                }
              </span>
            </li>
          } @empty {
            <li class="as__empty">—</li>
          }
        </ul>
      </section>
      <section class="as__col as__col--bad">
        <h4 class="as__h">{{ 'tradeBot.assessment.opposing' | translateContent }}</h4>
        <ul class="as__ul">
          @for (p of opposing(); track $index) {
            <li>
              <tb-md-text [source]="p.text"></tb-md-text>
              <span class="as__ev">
                @for (e of p.evidence; track $index) {
                  <tb-evidence-chip [evidence]="e" [runId]="runId()" (navigate)="navigate.emit($event)"></tb-evidence-chip>
                }
              </span>
            </li>
          } @empty {
            <li class="as__empty">—</li>
          }
        </ul>
      </section>
    </div>
  `,
  styles: `
    :host { display: block; container-type: inline-size; }
    .as { display: grid; gap: 10px; }
    @container (min-width: 480px) { .as { grid-template-columns: 1fr 1fr; } }
    .as__col { padding: 10px; border-radius: 8px; border: 1px solid var(--app-border); }
    .as__col--ok { background: var(--app-ok-bg); }
    .as__col--bad { background: var(--app-bad-bg); }
    .as__h { margin: 0 0 6px; font-size: 11px; letter-spacing: 0.06em; text-transform: uppercase; color: var(--app-text-muted); }
    .as__ul { margin: 0; padding: 0; list-style: none; display: grid; gap: 8px; font-size: 13px; }
    .as__ev { display: flex; flex-wrap: wrap; gap: 4px; margin-top: 4px; }
    .as__empty { color: var(--app-text-muted); }
  `,
})
export class AiAssessmentComponent {
  readonly supporting = input<readonly Point[]>([]);
  readonly opposing = input<readonly Point[]>([]);
  readonly runId = input.required<string>();
  readonly navigate = output<EvidenceTarget>();
}
