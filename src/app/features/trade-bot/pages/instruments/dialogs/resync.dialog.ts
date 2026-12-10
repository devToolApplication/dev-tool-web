import { ChangeDetectionStrategy, Component, computed, input, linkedSignal, output } from '@angular/core';
import type { Instrument } from '../../../models/instrument/instrument.model';
import { validateResyncFrom } from '../instruments.vm';

/** Tải lại dữ liệu nến từ một ngày (YYYY-MM-DD). */
@Component({
  selector: 'tb-resync-dialog',
  standalone: false,
  changeDetection: ChangeDetectionStrategy.OnPush,
  styles: `.dlg { display: grid; gap: 12px; } .dlg__actions { display: flex; justify-content: flex-end; gap: 8px; } .err { margin: 0; color: var(--app-bad); font-size: 0.8125rem; } .hint { margin: 0; font-size: 0.8125rem; color: var(--app-text-muted); }`,
  template: `
    @if (instrument(); as i) {
      <app-dialog [visible]="visible()" header="tradeBot.instruments.resyncTitle" width="440px" (visibleChange)="!$event && cancel.emit()">
        <div class="dlg">
          <p class="hint">{{ i.symbol }} · {{ 'tradeBot.instruments.resyncHint' | translateContent }}</p>
          <app-input-text label="tradeBot.instruments.from" placeholder="YYYY-MM-DD" [value]="from()" [invalid]="!!shownError()" [errorMessage]="shownError() ? (shownError()! | translateContent) : undefined" (valueChange)="from.set($event ?? ''); touched.set(true)"></app-input-text>
          @if (error()) {
            <p class="err" role="alert">{{ error() }}</p>
          }
          <div class="dlg__actions">
            <app-button variant="secondary" label="tradeBot.common.cancel" (buttonClick)="cancel.emit()"></app-button>
            <app-button label="tradeBot.instruments.resync" [loading]="saving()" [disabled]="!!fromError() || saving()" (buttonClick)="submit(i.id)"></app-button>
          </div>
        </div>
      </app-dialog>
    }
  `,
})
export class ResyncDialog {
  readonly visible = input(false);
  readonly instrument = input<Instrument | null>(null);
  readonly saving = input(false);
  readonly error = input<string | null>(null);
  readonly cancel = output<void>();
  readonly confirm = output<{ id: string; from: string }>();
  /** Mỗi lần mở hộp thoại, ô ngày và trạng thái đã chạm được đặt lại. */
  protected readonly from = linkedSignal<boolean, string>({ source: this.visible, computation: () => '' });
  protected readonly touched = linkedSignal<boolean, boolean>({ source: this.visible, computation: () => false });
  protected readonly fromError = computed(() => validateResyncFrom(this.from()));
  protected readonly shownError = computed(() => (this.touched() ? this.fromError() : null));


  protected submit(id: string): void {
    this.touched.set(true);
    if (this.fromError()) return;
    this.confirm.emit({ id, from: this.from().trim() });
  }
}
