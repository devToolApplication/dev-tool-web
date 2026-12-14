import { ChangeDetectionStrategy, Component, computed, input, linkedSignal, output } from '@angular/core';
import type { Instrument } from '../../../models/instrument/instrument.model';
import { RESYNC_PRESETS, presetDate, toResyncDate, validateResyncDate } from '../instruments.vm';

/** Tải lại dữ liệu nến từ một ngày chọn bằng bộ chọn ngày (hoặc nút nhanh). */
@Component({
  selector: 'tb-resync-dialog',
  standalone: false,
  changeDetection: ChangeDetectionStrategy.OnPush,
  styles: `.dlg { display: grid; gap: 12px; } .dlg__actions { display: flex; justify-content: flex-end; gap: 8px; } .err { margin: 0; color: var(--app-bad); font-size: 0.8125rem; } .presets { display: flex; flex-wrap: wrap; gap: 8px; } .hint { margin: 0; font-size: 0.8125rem; color: var(--app-text-muted); }`,
  template: `
    @if (instrument(); as i) {
      <app-dialog [visible]="visible()" header="tradeBot.instruments.resyncTitle" width="440px" (visibleChange)="!$event && cancel.emit()">
        <div class="dlg">
          <p class="hint">{{ i.symbol }} · {{ 'tradeBot.instruments.resyncHint' | translateContent }}</p>
          <app-date-picker
            label="tradeBot.instruments.from"
            dateFormat="dd/mm/yy"
            [value]="from()"
            [invalid]="!!shownError()"
            [errorMessage]="shownError() ? (shownError()! | translateContent) : undefined"
            (valueChange)="onPick($event)"
          ></app-date-picker>
          <div class="presets">
            @for (p of presets; track p.key) {
              <app-button size="sm" variant="secondary" [label]="p.key" (buttonClick)="pickPreset(p.months)"></app-button>
            }
          </div>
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
  protected readonly presets = RESYNC_PRESETS;
  /** Mỗi lần mở hộp thoại, ngày đã chọn và trạng thái đã chạm được đặt lại. */
  protected readonly from = linkedSignal<boolean, Date | null>({ source: this.visible, computation: () => null });
  protected readonly touched = linkedSignal<boolean, boolean>({ source: this.visible, computation: () => false });
  protected readonly fromError = computed(() => validateResyncDate(this.from()));
  protected readonly shownError = computed(() => (this.touched() ? this.fromError() : null));

  protected onPick(value: unknown): void {
    this.from.set(value instanceof Date ? value : null);
    this.touched.set(true);
  }

  protected pickPreset(months: number): void {
    this.from.set(presetDate(months));
    this.touched.set(true);
  }

  protected submit(id: string): void {
    this.touched.set(true);
    const d = this.from();
    if (this.fromError() || !d) return;
    this.confirm.emit({ id, from: toResyncDate(d) });
  }
}
