import { ChangeDetectionStrategy, Component, computed, inject } from '@angular/core';
import { I18nService } from '@core/i18n/i18n.service';
import { ThemeService } from '@core/theme/theme.service';
import type { SelectOption } from '@shared/ui/primitives/select/select';
import { THEME_PREFERENCES, parseThemePreference } from '../settings.vm';

/** Chọn giao diện sáng/tối hoặc theo hệ thống; áp dụng ngay và lưu trên trình duyệt. */
@Component({
  selector: 'app-theme-setting',
  standalone: false,
  changeDetection: ChangeDetectionStrategy.OnPush,
  styles: `
    :host { display: block; min-width: 0; }
    .row { display: grid; gap: 12px; }
    .desc { margin: 0; font-size: 0.875rem; color: var(--app-text-muted); }
    .now { margin: 0; font-size: 0.8125rem; color: var(--app-text-muted); }
  `,
  template: `
    <app-section-panel title="settings.theme.title">
      <div class="row" role="group" [attr.aria-label]="'settings.theme.title' | translateContent">
        <p class="desc">{{ 'settings.theme.description' | translateContent }}</p>
        <app-select-button [options]="options()" [value]="preference()" [allowEmpty]="false" (valueChange)="pick($event)"></app-select-button>
        <p class="now">{{ 'settings.theme.current' | translateContent }}: {{ currentLabel() }}</p>
      </div>
    </app-section-panel>
  `,
})
export class ThemeSettingComponent {
  private readonly theme = inject(ThemeService);
  private readonly i18n = inject(I18nService);
  protected readonly preference = computed(() => this.theme.preference());
  protected readonly options = computed<SelectOption[]>(() => {
    this.i18n.language();
    return THEME_PREFERENCES.map((p) => ({ label: this.i18n.t(`settings.theme.${p}`), value: p }));
  });
  protected readonly currentLabel = computed(() => {
    this.i18n.language();
    return this.i18n.t(`settings.theme.${this.theme.mode()}`);
  });

  protected pick(value: string | number | boolean | null): void {
    const preference = parseThemePreference(value);
    if (preference) this.theme.setPreference(preference);
  }
}
