import { ChangeDetectionStrategy, Component, computed, inject, input } from '@angular/core';
import { I18nService } from '@core/i18n/i18n.service';

@Component({
  selector: 'tb-verdict-badge',
  standalone: false,
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `<app-badge [label]="label()" [variant]="variant()" [size]="size()" [pulse]="running()"></app-badge>`,
})
export class VerdictBadgeComponent {
  private readonly i18n = inject(I18nService);
  readonly pass = input<boolean | null>(null);
  readonly running = input(false);
  readonly size = input<'sm' | 'md'>('md');

  protected readonly label = computed(() => {
    const [mark, key] = this.running()
      ? ['◌', 'running']
      : this.pass() === true
        ? ['✓', 'pass']
        : this.pass() === false
          ? ['✕', 'fail']
          : ['—', 'none'];
    return `${mark} ${this.i18n.t('tradeBot.verdict.' + key)}`;
  });
  protected readonly variant = computed<'success' | 'danger' | 'neutral'>(() =>
    this.running() ? 'neutral' : this.pass() === true ? 'success' : this.pass() === false ? 'danger' : 'neutral',
  );
}
