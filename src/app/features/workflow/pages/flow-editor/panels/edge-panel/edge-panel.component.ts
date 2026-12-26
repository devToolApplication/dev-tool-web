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
  readonly whenChange = output<{ readonly edgeId: string; readonly when: string }>();
  readonly target = output<{ readonly edgeId: string; readonly targetId: string }>();
  readonly removed = output<string>();
  private readonly i18n = inject(I18nService);

  fromLabel(name: string): string {
    return this.i18n.t('workflow.edge.from').replace('{name}', name);
  }

  onWhenChange(edgeId: string, value: unknown): void {
    if (typeof value === 'string') this.whenChange.emit({ edgeId, when: value });
  }

  onTargetChange(edgeId: string, value: unknown): void {
    if (typeof value === 'string') this.target.emit({ edgeId, targetId: value });
  }

  remove(): void {
    const edgeId = this.vm()?.edgeId;
    if (edgeId) this.removed.emit(edgeId);
  }
}
