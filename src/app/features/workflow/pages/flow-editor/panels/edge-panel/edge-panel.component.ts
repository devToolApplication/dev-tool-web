import { ChangeDetectionStrategy, Component, inject, input, output } from '@angular/core';
import { I18nService } from '@core/i18n/i18n.service';
import type { EdgePanelVm } from '../../flow-editor.vm';

@Component({
  selector: 'wf-edge-panel',
  standalone: false,
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './edge-panel.component.html',
  styleUrl: './edge-panel.component.css',
})
export class EdgePanelComponent {
  readonly vm = input<EdgePanelVm | null>(null);
  readonly readOnly = input(false);
  readonly conditionChange = output<{ readonly edgeId: string; readonly condition: string }>();
  readonly removed = output<string>();
  private readonly i18n = inject(I18nService);

  fromLabel(name: string): string {
    return this.i18n.t('workflow.edge.from').replace('{name}', name);
  }

  onConditionChange(edgeId: string, value: string | null): void {
    if (!this.readOnly() && value !== null) this.conditionChange.emit({ edgeId, condition: value });
  }

  toLabel(name: string): string {
    return this.i18n.t('workflow.edge.to').replace('{name}', name);
  }

  remove(): void {
    const edgeId = this.vm()?.edgeId;
    if (edgeId && !this.readOnly()) this.removed.emit(edgeId);
  }
}
