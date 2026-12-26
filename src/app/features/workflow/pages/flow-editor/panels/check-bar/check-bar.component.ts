import { ChangeDetectionStrategy, Component, computed, inject, input, output } from '@angular/core';
import { I18nService } from '@core/i18n/i18n.service';
import type { ProblemLineVm } from '../../flow-editor.vm';

@Component({
  selector: 'wf-check-bar',
  standalone: false,
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './check-bar.component.html',
  styleUrl: './check-bar.component.css',
})
export class CheckBarComponent {
  readonly lines = input<readonly ProblemLineVm[]>([]);
  readonly focus = output<string>();
  private readonly i18n = inject(I18nService);
  readonly displayLines = computed(() => this.lines().map((line) => {
    const translateParameter = (value: string): string => value.startsWith('workflow.')
      ? this.i18n.t(value)
      : value;
    return {
      ...line,
      text: line.message ?? this.i18n.t(line.key)
        .replaceAll('{name}', translateParameter(line.params.name))
        .replaceAll('{item}', translateParameter(line.params.item)),
    };
  }));

  focusElement(elementId: string): void {
    this.focus.emit(elementId);
  }
}
