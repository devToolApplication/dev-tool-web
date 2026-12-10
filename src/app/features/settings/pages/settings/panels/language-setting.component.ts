import { ChangeDetectionStrategy, Component, computed, inject } from '@angular/core';
import { I18nService } from '@core/i18n/i18n.service';
import type { AppLanguage } from '@core/i18n/i18n.service';
import type { SelectOption } from '@shared/ui/primitives/select/select';
import { LANGUAGE_OPTIONS } from '../settings.vm';

/** Chọn ngôn ngữ hiển thị; áp dụng ngay và lưu trên trình duyệt. */
@Component({
  selector: 'app-language-setting',
  standalone: false,
  changeDetection: ChangeDetectionStrategy.OnPush,
  styles: `
    :host { display: block; min-width: 0; }
    .row { display: grid; gap: 12px; }
    .desc { margin: 0; font-size: 0.875rem; color: var(--app-text-muted); }
  `,
  template: `
    <app-section-panel title="settings.language.title">
      <div class="row" role="group" [attr.aria-label]="'settings.language.title' | translateContent">
        <p class="desc">{{ 'settings.language.description' | translateContent }}</p>
        <app-select-button [options]="options" [value]="language()" [allowEmpty]="false" (valueChange)="pick($event)"></app-select-button>
      </div>
    </app-section-panel>
  `,
})
export class LanguageSettingComponent {
  private readonly i18n = inject(I18nService);
  protected readonly language = computed(() => this.i18n.language());
  protected readonly options: SelectOption[] = LANGUAGE_OPTIONS.map((o) => ({ label: o.label, value: o.value }));

  protected pick(value: string | number | boolean | null): void {
    if (value === 'vi' || value === 'en') this.i18n.setLanguage(value as AppLanguage);
  }
}
