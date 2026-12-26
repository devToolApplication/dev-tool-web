import { ChangeDetectionStrategy, Component, computed, inject, input, output, signal } from '@angular/core';
import { I18nService } from '@core/i18n/i18n.service';
import { orderRoles, plainText } from '../../flow-editor.vm';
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
  readonly query = signal('');
  readonly i18n = inject(I18nService);
  readonly selectedRoleMissing = computed(() => {
    const selected = this.selected();
    return selected !== null && !this.roles().some((role) => role.key === selected);
  });
  readonly visibleRoles = computed(() => {
    const language = this.i18n.language();
    const normalizedQuery = plainText(this.query().trim());
    return orderRoles(this.roles(), this.selected(), this.fallback()).filter((role) => {
      const searchableText = plainText(`${role.key} ${role.name[language]} ${role.hint[language]}`);
      return !normalizedQuery || searchableText.includes(normalizedQuery);
    });
  });

  onQueryChange(value: string | null): void {
    this.query.set(value ?? '');
  }

  choose(roleKey: string): void {
    this.selectedChange.emit(roleKey);
  }
}
