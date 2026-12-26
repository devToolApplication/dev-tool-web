import { ChangeDetectionStrategy, Component, inject, input, output } from '@angular/core';
import { I18nService } from '@core/i18n/i18n.service';
import type { NewFlowNode } from '@shared/ui/patterns/bpmn-editor/bpmn-editor.models';
import type { NodePanelVm } from '../../flow-editor.vm';

@Component({
  selector: 'wf-node-panel',
  standalone: false,
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './node-panel.component.html',
  styleUrl: './node-panel.component.css',
})
export class NodePanelComponent {
  readonly language = inject(I18nService).language;
  readonly vm = input<NodePanelVm | null>(null);
  readonly readOnly = input(false);
  readonly rename = output<string>();
  readonly modelChange = output<string>();
  readonly retryChange = output<number>();
  readonly blockChosen = output<NewFlowNode>();
  readonly removed = output<string>();
  readonly target = output<{ readonly edgeId: string; readonly targetId: string }>();
  readonly rounds = output<{ readonly gateId: string; readonly value: number }>();

  onRename(value: string | null): void {
    this.rename.emit(value ?? '');
  }

  onRetryChange(value: number): void {
    if ([0, 1, 3].includes(value)) this.retryChange.emit(value);
  }

  chooseBlock(choice: NodePanelVm['choices'][number]): void {
    const node = this.vm()?.node;
    if (!node) return;
    this.blockChosen.emit({ kind: choice.kind, block: choice.block, name: choice.name });
  }

  remove(): void {
    const nodeId = this.vm()?.node.id;
    if (nodeId) this.removed.emit(nodeId);
  }
}
