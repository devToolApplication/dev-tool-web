import { toStringOrNull } from '../../../utils/select-value';
import { ChangeDetectionStrategy, Component, computed, input, output, signal } from '@angular/core';
import type { Run } from '../../../models/run/run.model';

/** Chọn run cùng setup để so sánh với run hiện tại. */
@Component({
  selector: 'tb-compare-with-dialog',
  standalone: false,
  changeDetection: ChangeDetectionStrategy.OnPush,
  styles: `.dlg { display: grid; gap: 12px; } .dlg__actions { display: flex; justify-content: flex-end; gap: 8px; } .hint { margin: 0; font-size: 0.875rem; color: var(--app-text-muted); }`,
  template: `
    <app-dialog [visible]="visible()" header="tradeBot.compare.withTitle" width="480px" (visibleChange)="!$event && cancel.emit()">
      <div class="dlg">
        @if (options().length === 0) {
          <app-alert variant="info" message="tradeBot.compare.noOtherRun"></app-alert>
        } @else {
          <p class="hint">{{ 'tradeBot.compare.withHint' | translateContent }}</p>
          <app-select label="tradeBot.compare.withRun" [options]="options()" [value]="picked()" (valueChange)="picked.set(toPicked($event))"></app-select>
        }
        <div class="dlg__actions">
          <app-button variant="secondary" label="tradeBot.common.cancel" (buttonClick)="cancel.emit()"></app-button>
          <app-button label="tradeBot.compare.go" [disabled]="!picked()" (buttonClick)="confirm()"></app-button>
        </div>
      </div>
    </app-dialog>
  `,
})
export class CompareWithDialog {
  readonly visible = input(false);
  readonly currentRunId = input.required<string>();
  readonly runs = input<readonly Run[]>([]);
  readonly cancel = output<void>();
  readonly chosen = output<string>();
  protected readonly picked = signal<string | null>(null);
  protected readonly toPicked = toStringOrNull;
  protected readonly options = computed(() => this.runs().filter((r) => r.runId !== this.currentRunId()).map((r) => ({ label: `v${r.version} · ${r.runId}`, value: r.runId })));

  protected confirm(): void {
    const id = this.picked();
    if (id) this.chosen.emit(id);
  }
}
