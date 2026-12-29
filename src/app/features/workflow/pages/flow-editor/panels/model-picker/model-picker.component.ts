import { ChangeDetectionStrategy, Component, computed, inject, input, output } from '@angular/core';
import { I18nService } from '@core/i18n/i18n.service';
import { orderRoles } from '../../flow-editor.vm';
import type { ModelRoleDto } from '../../../../models/workflow.dto';

@Component({
  selector: 'wf-model-picker',
  standalone: false,
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './model-picker.component.html',
  styleUrl: './model-picker.component.css',
})
export class ModelPickerComponent {
  readonly roles = input<readonly ModelRoleDto[]>([]);
  readonly selected = input<string | null>(null);
  readonly fallback = input<string | null>(null);
  readonly readOnly = input(false);
  readonly selectedChange = output<string>();
  private readonly i18n = inject(I18nService);
  readonly options = computed(() => {
    const language = this.i18n.language();
    return orderRoles(this.roles(), this.selected(), this.fallback()).map((role) => ({
      label: role.name[language],
      value: role.key,
    }));
  });
  readonly selectedRoleMissing = computed(() => {
    const selected = this.selected();
    return selected !== null && !this.roles().some((role) => role.key === selected);
  });

  onSelect(value: unknown): void {
    if (!this.readOnly() && typeof value === 'string') this.selectedChange.emit(value);
  }
}
