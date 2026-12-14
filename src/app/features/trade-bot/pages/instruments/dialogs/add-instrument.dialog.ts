import { ChangeDetectionStrategy, Component, computed, input, output, signal } from '@angular/core';
import type { SelectOption } from '@shared/ui/primitives/select/select';

/** Thêm coin: chọn mã từ danh sách mã sàn còn thêm được; lỗi từ máy chủ hiện ngay dưới ô chọn. */
@Component({
  selector: 'tb-add-instrument-dialog',
  standalone: false,
  changeDetection: ChangeDetectionStrategy.OnPush,
  styles: `.dlg { display: grid; gap: 12px; } .dlg__actions { display: flex; justify-content: flex-end; gap: 8px; } .hint { margin: 0; font-size: 0.8125rem; color: var(--app-text-muted); }`,
  template: `
    <app-dialog [visible]="visible()" header="tradeBot.instruments.addTitle" width="440px" (visibleChange)="!$event && cancel.emit()">
      <div class="dlg">
        @if (loadError(); as loadErr) {
          <app-error-state [message]="loadErr" retryLabel="retry" (retry)="onRetry()"></app-error-state>
        } @else {
          <app-auto-complete
            label="tradeBot.instruments.symbol"
            placeholder="tradeBot.instruments.symbolPick"
            helpText="tradeBot.instruments.symbolHelp"
            [options]="symbolOptions()"
            [value]="symbol()"
            [invalid]="!!shownError()"
            [errorMessage]="shownError() ?? undefined"
            (valueChange)="onType($event)"
          ></app-auto-complete>
          @if (!loading() && options().length === 0) {
            <p class="hint">{{ 'tradeBot.instruments.symbolsEmpty' | translateContent }}</p>
          }
        }
        <div class="dlg__actions">
          <app-button variant="secondary" label="tradeBot.common.cancel" (buttonClick)="cancel.emit()"></app-button>
          <app-button label="tradeBot.instruments.add" [loading]="saving()" [disabled]="!canSubmit() || saving()" (buttonClick)="submit()"></app-button>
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
  /** Mã sàn có thể thêm do máy chủ trả về. */
  readonly options = input<readonly string[]>([]);
  readonly loading = input(false);
  /** Lỗi khi tải danh sách mã: hiện trạng thái lỗi và khoá nút Thêm. */
  readonly loadError = input<string | null>(null);
  readonly cancel = output<void>();
  readonly confirm = output<string>();
  readonly search = output<string>();
  readonly retry = output<void>();
  protected readonly symbol = signal('');
  protected readonly touched = signal(false);
  protected readonly symbolOptions = computed<SelectOption[]>(() => this.options().map((s) => ({ label: s, value: s })));
  private readonly normalized = computed(() => this.symbol().trim().toUpperCase());
  protected readonly canSubmit = computed(() => !this.loadError() && this.options().includes(this.normalized()));
  /** Có gõ nhưng chưa chọn đúng một mã trong danh sách thì nhắc chọn từ danh sách. */
  private readonly pickError = computed(() => (this.touched() && this.normalized() !== '' && !this.canSubmit() && !this.loadError() ? 'tradeBot.instruments.symbolPick' : null));
  protected readonly shownError = computed(() => this.serverError() ?? this.pickError());

  protected onType(value: string | null): void {
    this.symbol.set(value ?? '');
    this.touched.set(true);
    this.search.emit(this.symbol().trim());
  }

  protected onRetry(): void {
    this.retry.emit();
  }

  protected submit(): void {
    this.touched.set(true);
    if (!this.canSubmit()) return;
    this.confirm.emit(this.normalized());
  }
}
