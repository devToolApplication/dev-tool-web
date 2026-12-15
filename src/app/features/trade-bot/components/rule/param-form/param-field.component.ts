import { ChangeDetectionStrategy, Component, computed, input, output } from '@angular/core';
import { formatIntegerList, parseIntegerList, type ParamFieldVm } from './param-form.vm';

/** Một ô tham số: chọn điều khiển theo `kind`. Lá thuần, không store. Rỗng phát `null`. */
@Component({
  selector: 'tb-param-field',
  standalone: false,
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    @switch (field().kind) {
      @case ('enum') {
        <app-select [label]="field().name" [options]="field().options" [value]="textValue()" [required]="field().required" [showClear]="!field().required" [invalid]="invalid()" [errorMessage]="message()" (valueChange)="onValue($event)" />
      }
      @case ('enumList') {
        <app-input-multi [label]="field().name" [options]="field().options" [value]="listValue()" [required]="field().required" [invalid]="invalid()" [errorMessage]="message()" (valueChange)="onValue($event)" />
      }
      @case ('integerList') {
        <app-input-text [label]="field().name" [value]="listText()" [required]="field().required" [helpText]="range()" [invalid]="invalid()" [errorMessage]="message()" (valueChange)="onList($event ?? '')" />
      }
      @default {
        <app-input-number [label]="field().name" [value]="numberValue()" [min]="field().min ?? undefined" [max]="field().max ?? undefined" [step]="field().step ?? undefined" [required]="field().required" [helpText]="range()" [invalid]="invalid()" [errorMessage]="message()" (valueChange)="onValue($event)" />
      }
    }
  `,
})
export class ParamFieldComponent {
  readonly field = input.required<ParamFieldVm>();
  /** Lỗi do BE trả về cho tham số này (hiện khi chưa có lỗi cục bộ). */
  readonly serverError = input<string | null>(null);
  readonly valueChange = output<unknown>();

  protected readonly message = computed(() => this.field().error?.key ?? this.serverError() ?? undefined);
  protected readonly invalid = computed(() => this.message() !== undefined);
  protected readonly textValue = computed(() => (typeof this.field().value === 'string' ? (this.field().value as string) : null));
  protected readonly numberValue = computed(() => (typeof this.field().value === 'number' ? (this.field().value as number) : null));
  protected readonly listValue = computed(() => (Array.isArray(this.field().value) ? (this.field().value as string[]) : []));
  protected readonly listText = computed(() => formatIntegerList(this.field().value));
  protected readonly range = computed(() => {
    const { min, max } = this.field();
    return min !== null && max !== null ? `${min} – ${max}` : undefined;
  });

  onValue(v: unknown): void {
    this.valueChange.emit(v);
  }

  onList(text: string): void {
    this.valueChange.emit(parseIntegerList(text));
  }
}
