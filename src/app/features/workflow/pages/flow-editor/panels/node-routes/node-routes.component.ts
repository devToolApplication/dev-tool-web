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
  readonly conditionChange = output<{ readonly edgeId: string; readonly condition: string }>();
  readonly orderChange = output<readonly { readonly edgeId: string; readonly order: number }[]>();
  readonly defaultChange = output<string>();
  readonly presetChange = output<NodeRoutesVm['preset']>();
  readonly rounds = output<{ readonly gateId: string; readonly value: number }>();

  onConditionChange(edgeId: string, value: string | null): void {
    if (!this.readOnly() && value !== null) this.conditionChange.emit({ edgeId, condition: value });
  }

  insertVariable(edgeId: string, variable: 'result' | 'round'): void {
    const row = this.vm()?.rows.find((candidate) => candidate.edgeId === edgeId);
    if (!row || row.isDefault || this.readOnly()) return;
    const input = document.getElementById(`wf-expression-${edgeId}`) as HTMLInputElement | null;
    const current = input?.value ?? row.condition ?? '';
    const start = input?.selectionStart ?? current.length;
    const end = input?.selectionEnd ?? start;
    const condition = `${current.slice(0, start)}${variable}${current.slice(end)}`;
    this.conditionChange.emit({ edgeId, condition });
    input?.focus();
    input?.setSelectionRange(start + variable.length, start + variable.length);
  }

  move(edgeId: string, delta: number): void {
    if (this.readOnly()) return;
    const rows = [...(this.vm()?.rows ?? [])];
    const currentIndex = rows.findIndex((row) => row.edgeId === edgeId);
    const targetIndex = currentIndex + delta;
    if (currentIndex < 0 || targetIndex < 0 || targetIndex >= rows.length) return;
    const current = rows[currentIndex];
    const target = rows[targetIndex];
    if (!current || !target) return;
    this.orderChange.emit([
      { edgeId: current.edgeId, order: target.order },
      { edgeId: target.edgeId, order: current.order },
    ]);
  }

  setDefault(edgeId: string): void {
    if (this.readOnly()) return;
    this.defaultChange.emit(edgeId);
  }

  applyPreset(value: unknown): void {
    if (this.readOnly() || value !== 'outcomes') return;
    this.presetChange.emit(this.vm()?.preset ?? []);
  }

  changeRounds(gateId: string, delta: number): void {
    if (this.readOnly()) return;
    const currentValue = this.vm()?.roundsValue ?? 5;
    const nextValue = clampRounds(currentValue + delta);
    if (nextValue !== currentValue) this.rounds.emit({ gateId, value: nextValue });
  }
}
