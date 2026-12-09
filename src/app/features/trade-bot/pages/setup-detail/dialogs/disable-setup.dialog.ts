import { ChangeDetectionStrategy, Component, computed, input, output, signal } from '@angular/core';

@Component({
  selector: 'tb-disable-setup-dialog',
  standalone: false,
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <app-dialog [visible]="visible()" header="tradeBot.setupDetail.disable.title" width="480px" (visibleChange)="!$event && cancel.emit()">
      <div class="dlg">
        <p class="dlg__hint">{{ 'tradeBot.setupDetail.disable.hint' | translateContent }}</p>
        <app-input-area label="tradeBot.setupDetail.reason" [required]="true" [rows]="3" [value]="reason()" (valueChange)="reason.set($event ?? '')"></app-input-area>
        @if (error()) {
          <p class="dlg__error" role="alert">{{ error() }}</p>
        }
        <div class="dlg__actions">
          <app-button variant="secondary" label="tradeBot.common.cancel" (buttonClick)="cancel.emit()"></app-button>
          <app-button variant="destructive" label="tradeBot.setupDetail.disable.confirm" [disabled]="!canSubmit()" [loading]="saving()" (buttonClick)="submit()"></app-button>
        </div>
      </div>
    </app-dialog>
  `,
  styleUrl: './dialog.css',
})
export class DisableSetupDialog {
  readonly visible = input(false);
  readonly saving = input(false);
  readonly error = input<string | null>(null);
  readonly confirm = output<string>();
  readonly cancel = output<void>();
  protected readonly reason = signal('');
  protected readonly canSubmit = computed(() => !!this.reason().trim() && !this.saving());

  protected submit(): void {
    if (this.canSubmit()) this.confirm.emit(this.reason().trim());
  }
}
