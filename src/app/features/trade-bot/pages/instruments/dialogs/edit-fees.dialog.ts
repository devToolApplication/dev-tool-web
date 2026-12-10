import { ChangeDetectionStrategy, Component, computed, input, linkedSignal, output } from '@angular/core';
import type { Instrument, InstrumentFees } from '../../../models/instrument/instrument.model';
import { validateFee } from '../instruments.vm';

/** Sửa phí, trượt giá (0–5%) và thẻ của coin. */
@Component({
  selector: 'tb-edit-fees-dialog',
  standalone: false,
  changeDetection: ChangeDetectionStrategy.OnPush,
  styles: `.dlg { display: grid; gap: 12px; } .row { display: grid; gap: 12px; grid-template-columns: minmax(0, 1fr); } @media (min-width: 520px) { .row { grid-template-columns: repeat(2, minmax(0, 1fr)); } } .dlg__actions { display: flex; justify-content: flex-end; gap: 8px; } .err { margin: 0; color: var(--app-bad); font-size: 0.8125rem; }`,
  template: `
    @if (instrument(); as i) {
      <app-dialog [visible]="visible()" header="tradeBot.instruments.feesTitle" width="480px" (visibleChange)="!$event && cancel.emit()">
        <div class="dlg">
          <div class="row">
            <app-input-number label="tradeBot.instruments.col.fee" suffix="%" [min]="0" [max]="5" [maxFractionDigits]="4" [value]="fee()" [invalid]="!!feeError()" [errorMessage]="feeError() ? (feeError()! | translateContent) : undefined" (valueChange)="fee.set($event)"></app-input-number>
            <app-input-number label="tradeBot.instruments.col.slippage" suffix="%" [min]="0" [max]="5" [maxFractionDigits]="4" [value]="slip()" [invalid]="!!slipError()" [errorMessage]="slipError() ? (slipError()! | translateContent) : undefined" (valueChange)="slip.set($event)"></app-input-number>
          </div>
          <app-input-text label="tradeBot.instruments.tags" placeholder="major, alt" [value]="tags()" (valueChange)="tags.set($event ?? '')"></app-input-text>
          @if (error()) {
            <p class="err" role="alert">{{ error() }}</p>
          }
          <div class="dlg__actions">
            <app-button variant="secondary" label="tradeBot.common.cancel" (buttonClick)="cancel.emit()"></app-button>
            <app-button label="tradeBot.setupDetail.editor.save" [loading]="saving()" [disabled]="!valid() || saving()" (buttonClick)="submit(i.id)"></app-button>
          </div>
        </div>
      </app-dialog>
    }
  `,
})
export class EditFeesDialog {
  readonly visible = input(false);
  readonly instrument = input<Instrument | null>(null);
  readonly saving = input(false);
  readonly error = input<string | null>(null);
  readonly cancel = output<void>();
  readonly confirm = output<{ id: string; fees: InstrumentFees }>();
  /** Giá trị form nạp lại từ coin mỗi lần mở hộp thoại; đóng thì giữ nguyên. */
  private readonly opened = computed(() => (this.visible() ? this.instrument() : null));
  protected readonly fee = linkedSignal<Instrument | null, number | null>({ source: this.opened, computation: (i, prev) => (i ? i.feePct : (prev?.value ?? 0)) });
  protected readonly slip = linkedSignal<Instrument | null, number | null>({ source: this.opened, computation: (i, prev) => (i ? i.slippagePct : (prev?.value ?? 0)) });
  protected readonly tags = linkedSignal<Instrument | null, string>({ source: this.opened, computation: (i, prev) => (i ? i.tags.join(', ') : (prev?.value ?? '')) });
  protected readonly feeError = computed(() => validateFee(this.fee()));
  protected readonly slipError = computed(() => validateFee(this.slip()));
  protected readonly valid = computed(() => !this.feeError() && !this.slipError());


  protected submit(id: string): void {
    const fee = this.fee();
    const slip = this.slip();
    if (!this.valid() || fee === null || slip === null) return;
    this.confirm.emit({ id, fees: { feePct: fee, slippagePct: slip, tags: this.tags().split(',').map((t) => t.trim()).filter(Boolean) } });
  }
}
