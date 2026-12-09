import { ChangeDetectionStrategy, Component, computed, input, output, signal } from '@angular/core';

@Component({
  selector: 'tb-resolve-thread-dialog',
  standalone: false,
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <app-dialog [visible]="visible()" header="tradeBot.thread.resolve.title" width="480px" (visibleChange)="!$event && cancel.emit()">
      <div class="dlg">
        <p class="dlg__hint">{{ 'tradeBot.thread.resolve.hint' | translateContent }}</p>
        <app-input-area label="tradeBot.thread.resolve.conclusion" [required]="true" [rows]="4" [value]="conclusion()" (valueChange)="conclusion.set($event ?? '')"></app-input-area>
        @if (error()) {
          <p class="dlg__error" role="alert">{{ error() }}</p>
        }
        <div class="dlg__actions">
          <app-button variant="secondary" label="tradeBot.common.cancel" (buttonClick)="cancel.emit()"></app-button>
          <app-button label="tradeBot.thread.resolve.confirm" [disabled]="!canSubmit()" [loading]="saving()" (buttonClick)="submit()"></app-button>
        </div>
      </div>
    </app-dialog>
  `,
  styles: `
    .dlg { display: grid; gap: 12px; }
    .dlg__hint { margin: 0; color: var(--app-text-muted); font-size: 13px; }
    .dlg__error { margin: 0; color: var(--app-bad); font-size: 13px; }
    .dlg__actions { display: flex; justify-content: flex-end; gap: 8px; }
  `,
})
export class ResolveThreadDialogComponent {
  readonly visible = input(false);
  readonly saving = input(false);
  readonly error = input<string | null>(null);
  readonly confirm = output<string>();
  readonly cancel = output<void>();
  protected readonly conclusion = signal('');
  protected readonly canSubmit = computed(() => !!this.conclusion().trim() && !this.saving());

  protected submit(): void {
    if (this.canSubmit()) this.confirm.emit(this.conclusion().trim());
  }
}
