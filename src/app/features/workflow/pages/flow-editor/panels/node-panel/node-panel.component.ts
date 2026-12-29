import { ChangeDetectionStrategy, Component, computed, inject, input, output } from '@angular/core';
import { I18nService } from '@core/i18n/i18n.service';
import type { NewFlowNode } from '@shared/ui/patterns/bpmn-editor/bpmn-editor.models';
import { isValidRetryDelays, isValidWaitMinutes } from '../../../../models/flow-check';
import type { NodePanelVm, NodeRoutesVm } from '../../flow-editor.vm';

@Component({
  selector: 'wf-node-panel',
  standalone: false,
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './node-panel.component.html',
  styleUrl: './node-panel.component.css',
})
export class NodePanelComponent {
  readonly language = inject(I18nService).language;
  private readonly i18n = inject(I18nService);
  readonly vm = input<NodePanelVm | null>(null);
  readonly readOnly = input(false);
  readonly modelChange = output<string>();
  readonly retryDelaysChange = output<{ readonly nodeId: string; readonly value: string }>();
  readonly maxWaitChange = output<{ readonly nodeId: string; readonly value: number }>();
  readonly blockChosen = output<NewFlowNode>();
  readonly removed = output<string>();
  readonly conditionChange = output<{ readonly edgeId: string; readonly condition: string }>();
  readonly orderChange = output<readonly { readonly edgeId: string; readonly order: number }[]>();
  readonly defaultChange = output<string>();
  readonly presetChange = output<NodeRoutesVm['preset']>();
  readonly rounds = output<{ readonly gateId: string; readonly value: number }>();
  readonly retryOptions = computed(() => {
    this.language();
    return [
      { label: this.i18n.t('workflow.node.retryDelays.quick'), value: '1,5' },
      { label: this.i18n.t('workflow.node.retryDelays.default'), value: '1,5,15' },
      { label: this.i18n.t('workflow.node.retryDelays.extended'), value: '1,5,15,30' },
    ];
  });
  readonly maxWaitOptions = computed(() => {
    this.language();
    return [
      { label: this.i18n.t('workflow.node.maxWait.oneDay'), value: 1440 },
      { label: this.i18n.t('workflow.node.maxWait.threeDays'), value: 4320 },
      { label: this.i18n.t('workflow.node.maxWait.eightDays'), value: 11520 },
    ];
  });

  onRetryDelaysChange(value: unknown): void {
    const nodeId = this.vm()?.node.id;
    if (!this.readOnly() && nodeId && typeof value === 'string' && isValidRetryDelays(value)) {
      this.retryDelaysChange.emit({ nodeId, value });
    }
  }

  onMaxWaitChange(value: unknown): void {
    const nodeId = this.vm()?.waitNodeId;
    if (!this.readOnly() && nodeId && typeof value === 'number' && isValidWaitMinutes(value)) {
      this.maxWaitChange.emit({ nodeId, value });
    }
  }

  chooseBlock(choice: NodePanelVm['choices'][number]): void {
    const node = this.vm()?.node;
    if (!node || node.kind === 'wait' || node.kind === 'waitBoundary' || this.readOnly()) return;
    this.blockChosen.emit({ kind: choice.kind, block: choice.block, name: choice.name });
  }

  remove(): void {
    const node = this.vm()?.node;
    if (node && node.kind !== 'start' && node.kind !== 'wait' && node.kind !== 'waitBoundary' && !this.readOnly()) {
      this.removed.emit(node.id);
    }
  }
}
