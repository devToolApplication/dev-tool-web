import { toNumberOrNull, type SelectEmitted } from '../../../../utils/select-value';
import { ChangeDetectionStrategy, Component, computed, inject, input, output } from '@angular/core';
import { I18nService } from '@core/i18n/i18n.service';
import type { Review } from '../../../../models/review/review.model';
import { versionOptionLabel } from './review-tab.vm';

@Component({
  selector: 'tb-review-version-select',
  standalone: false,
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <app-select
      label="tradeBot.review.version"
      [options]="options()"
      [value]="selected()"
      (valueChange)="onVersionChange($event)"
    ></app-select>
  `,
})
export class ReviewVersionSelectComponent {
  private readonly i18n = inject(I18nService);
  readonly reviews = input.required<readonly Review[]>();
  readonly selected = input<number | null>(null);
  readonly versionChange = output<number>();

  protected onVersionChange(value: SelectEmitted): void {
    const version = toNumberOrNull(value);
    if (version !== null) this.versionChange.emit(version);
  }

  protected readonly options = computed(() => {
    const texts = { version: this.i18n.t('tradeBot.review.versionWord'), versus: this.i18n.t('tradeBot.review.versus') };
    const list = this.reviews();
    return [...list].reverse().map((r) => ({
      label: versionOptionLabel(r, list.find((x) => x.version === r.version - 1) ?? null, texts),
      value: r.version,
    }));
  });
}
