import { ChangeDetectionStrategy, Component, input, output } from '@angular/core';
import type { NodeRoutesVm } from '../../flow-editor.vm';

export function clampRounds(value: number): number {
  if (!Number.isFinite(value)) return 1;
  return Math.min(10, Math.max(1, Math.round(value)));
}

@Component({
  selector: 'wf-node-routes',
  standalone: false,
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './node-routes.component.html',
  styleUrl: './node-routes.component.css',
})
export class NodeRoutesComponent {
  readonly vm = input<NodeRoutesVm | null>(null);
  readonly readOnly = input(false);
  readonly target = output<{ readonly edgeId: string; readonly targetId: string }>();
  readonly rounds = output<{ readonly gateId: string; readonly value: number }>();

  onTargetChange(edgeId: string, value: unknown): void {
    if (typeof value === 'string') this.target.emit({ edgeId, targetId: value });
  }

  changeRounds(gateId: string, delta: number): void {
    const currentValue = this.vm()?.roundsValue ?? 5;
    const nextValue = clampRounds(currentValue + delta);
    if (nextValue !== currentValue) this.rounds.emit({ gateId, value: nextValue });
  }
}
