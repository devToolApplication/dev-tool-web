import { toStringOrNull } from '../../../utils/select-value';
import { ChangeDetectionStrategy, Component, computed, input, output, signal } from '@angular/core';
import type { Run } from '../../../models/run/run.model';
import type { Violation } from '../setup-detail.vm';
import { eligibleApproveRuns } from '../setup-detail.vm';

@Component({
  selector: 'tb-approve-setup-dialog',
  standalone: false,
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <app-dialog [visible]="visible()" header="tradeBot.setupDetail.approve.title" width="520px" (visibleChange)="!$event && cancel.emit()">
      <div class="dlg">
        <p class="dlg__hint">{{ 'tradeBot.setupDetail.approve.hint' | translateContent }}</p>
        @if (options().length === 0) {
          <app-alert variant="warning" message="tradeBot.setupDetail.approve.noRun"></app-alert>
        } @else {
          <app-select label="tradeBot.setupDetail.approve.run" [options]="options()" [value]="selectedRunId()" (valueChange)="picked.set(toPicked($event))"></app-select>
        }
        <app-input-area label="tradeBot.setupDetail.reason" [required]="true" [rows]="3" [value]="reason()" (valueChange)="reason.set($event ?? '')"></app-input-area>
        @if (violations().length) {
          <ul class="dlg__errors" role="alert">
            @for (v of violations(); track v.rule) {
              <li>{{ v.message }}</li>
            }
          </ul>
        } @else if (error()) {
          <p class="dlg__error" role="alert">{{ error() }}</p>
        }
        <div class="dlg__actions">
          <app-button variant="secondary" label="tradeBot.common.cancel" (buttonClick)="cancel.emit()"></app-button>
          <app-button label="tradeBot.setupDetail.approve.confirm" [disabled]="!canSubmit()" [loading]="saving()" (buttonClick)="submit()"></app-button>
        </div>
      </div>
    </app-dialog>
  `,
  styleUrl: './dialog.css',
})
export class ApproveSetupDialog {
  readonly visible = input(false);
  readonly runs = input.required<readonly Run[]>();
  readonly version = input.required<number>();
  /** Run chọn sẵn (đến từ nút Duyệt ở báo cáo run). */
  readonly initialRunId = input<string | null>(null);
  readonly saving = input(false);
  readonly violations = input<readonly Violation[]>([]);
  readonly error = input<string | null>(null);
  readonly confirm = output<{ runId: string; reason: string }>();
  readonly cancel = output<void>();

  protected readonly reason = signal('');
  protected readonly picked = signal<string | null>(null);
  protected readonly toPicked = toStringOrNull;
  protected readonly eligible = computed(() => eligibleApproveRuns(this.runs(), this.version()));
  protected readonly options = computed(() => this.eligible().map((r) => ({ label: `${r.runId} · CAGR ${r.summary?.cagrPct ?? '—'}%`, value: r.runId })));
  protected readonly selectedRunId = computed(() => this.picked() ?? this.eligible().find((r) => r.runId === this.initialRunId())?.runId ?? this.eligible()[0]?.runId ?? '');
  protected readonly canSubmit = computed(() => !!this.reason().trim() && this.eligible().length > 0 && !this.saving());

  protected submit(): void {
    if (this.canSubmit()) this.confirm.emit({ runId: this.selectedRunId(), reason: this.reason().trim() });
  }
}
