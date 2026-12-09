import { ChangeDetectionStrategy, Component, computed, inject, input, output } from '@angular/core';
import { I18nService } from '@core/i18n/i18n.service';
import type { Evidence } from '../../models/review/review.model';
import { evidenceTarget } from '../../utils/evidence-navigation';
import type { EvidenceTarget } from '../../utils/evidence-navigation';

@Component({
  selector: 'tb-evidence-chip',
  standalone: false,
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <app-chip
      variant="link"
      [interactive]="true"
      [label]="label()"
      [disabled]="target() === null"
      [disabledReason]="target() === null ? 'tradeBot.evidence.unavailable' : null"
      (chipClick)="onClick()"
    ></app-chip>
  `,
})
export class EvidenceChipComponent {
  private readonly i18n = inject(I18nService);
  readonly evidence = input.required<Evidence>();
  readonly runId = input.required<string>();
  readonly navigate = output<EvidenceTarget>();

  protected readonly target = computed(() => evidenceTarget(this.evidence(), this.runId()));
  protected readonly label = computed(() => {
    const e = this.evidence();
    return e.count === null ? e.label : `${e.label} · ${e.count} ${this.i18n.t('tradeBot.evidence.trades')}`;
  });

  protected onClick(): void {
    const t = this.target();
    if (t) this.navigate.emit(t);
  }
}
