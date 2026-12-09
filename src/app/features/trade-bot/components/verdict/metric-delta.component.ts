import { ChangeDetectionStrategy, Component, computed, input } from '@angular/core';
import { formatSigned } from '@shared/utils/number-format';

@Component({
  selector: 'tb-metric-delta',
  standalone: false,
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `<span class="delta num" [class]="'delta--' + tone()">{{ text() | translateContent }}</span>`,
  styles: `
    .delta--good { color: var(--app-ok); }
    .delta--bad { color: var(--app-bad); }
    .delta--flat, .delta--none { color: var(--app-text-muted); }
  `,
})
export class MetricDeltaComponent {
  readonly value = input<number | null>(null);
  readonly betterWhen = input<'higher' | 'lower'>('higher');
  readonly digits = input(1);

  protected readonly tone = computed<'good' | 'bad' | 'flat' | 'none'>(() => {
    const v = this.value();
    if (v === null) return 'none';
    if (v === 0) return 'flat';
    return (v > 0) === (this.betterWhen() === 'higher') ? 'good' : 'bad';
  });
  protected readonly text = computed(() => (this.value() === null ? 'tradeBot.delta.first' : formatSigned(this.value(), this.digits())));
}
