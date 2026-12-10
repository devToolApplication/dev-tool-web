import { ChangeDetectionStrategy, Component, computed, input, output, signal } from '@angular/core';
import { validateSymbol } from '../instruments.vm';

/** Thêm coin theo mã cặp; lỗi từ máy chủ (ví dụ không có trên sàn) hiện ngay dưới ô nhập. */
@Component({
  selector: 'tb-add-instrument-dialog',
  standalone: false,
  changeDetection: ChangeDetectionStrategy.OnPush,
  styles: `.dlg { display: grid; gap: 12px; } .dlg__actions { display: flex; justify-content: flex-end; gap: 8px; }`,
  template: `
    <app-dialog [visible]="visible()" header="tradeBot.instruments.addTitle" width="440px" (visibleChange)="!$event && cancel.emit()">
      <div class="dlg">
        <app-input-text
          label="tradeBot.instruments.symbol"
          placeholder="BTCUSDT"
          helpText="tradeBot.instruments.symbolHelp"
          [value]="symbol()"
          [invalid]="!!shownError()"
          [errorMessage]="shownError() ?? undefined"
          (valueChange)="symbol.set($event ?? ''); touched.set(true)"
        ></app-input-text>
        <div class="dlg__actions">
          <app-button variant="secondary" label="tradeBot.common.cancel" (buttonClick)="cancel.emit()"></app-button>
          <app-button label="tradeBot.instruments.add" [loading]="saving()" [disabled]="!!localError() || saving()" (buttonClick)="submit()"></app-button>
        </div>
      </div>
    </app-dialog>
  `,
})
export class AddInstrumentDialog {
  readonly visible = input(false);
  readonly saving = input(false);
  /** Lỗi trả về từ máy chủ (key i18n hoặc câu thông báo). */
  readonly serverError = input<string | null>(null);
  readonly cancel = output<void>();
  readonly confirm = output<string>();
  protected readonly symbol = signal('');
  protected readonly touched = signal(false);
  protected readonly localError = computed(() => validateSymbol(this.symbol()));
  protected readonly shownError = computed(() => this.serverError() ?? (this.touched() ? this.localError() : null));

  protected submit(): void {
    this.touched.set(true);
    if (this.localError()) return;
    this.confirm.emit(this.symbol().trim().toUpperCase());
  }
}
