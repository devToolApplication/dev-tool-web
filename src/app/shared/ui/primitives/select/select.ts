import { Component, ElementRef, HostListener, Input, inject } from '@angular/core';
import { BaseInput, provideValueAccessor } from '../base-input';

export type SelectValue = string | number | boolean | null;

export interface SelectOption {
  label: string;
  value: SelectValue;
  disabled?: boolean;
  count?: number;
}

export interface SelectOptionGroup {
  label: string;
  value?: SelectValue;
  disabled?: boolean;
  items: SelectOption[];
}

export type SelectOptions = SelectOption[] | SelectOptionGroup[];

@Component({
  selector: 'app-select',
  standalone: false,
  templateUrl: './select.html',
  styleUrls: ['./select.css'],
  providers: [provideValueAccessor(() => Select)],
})
export class Select extends BaseInput<SelectValue> {
  @Input() options: SelectOptions | null = [];

  @Input() optionLabel = 'label';
  @Input() optionValue = 'value';
  @Input() optionDisabled = 'disabled';
  @Input() group = false;
  @Input() optionGroupLabel = 'label';
  @Input() optionGroupChildren = 'items';

  @Input() loading = false;
  @Input() showClear = false;
  @Input() showEmptyValueLabel = false;
  @Input() inline = false;

  dropdownOpen = false;
  private readonly host = inject<ElementRef<HTMLElement>>(ElementRef);

  constructor() {
    super();
  }

  /** Danh sách phẳng khi `group` tắt. */
  get flatOptions(): SelectOption[] {
    return (this.options as SelectOption[] | null) ?? [];
  }

  /** Danh sách theo nhóm khi `group` bật. */
  get groupedOptions(): SelectOptionGroup[] {
    return (this.options as SelectOptionGroup[] | null) ?? [];
  }

  get selectedLabel(): string {
    if (this.value == null) return '';
    if (this.value === '') {
      return this.showEmptyValueLabel
        ? (this.flatOptions.find((option) => option.value === '')?.label ?? '')
        : '';
    }
    if (!this.group) {
      const opt = this.flatOptions.find((o) => o.value === this.value);
      return opt?.label ?? String(this.value);
    }
    for (const grp of this.groupedOptions) {
      const opt = grp.items.find((o) => o.value === this.value);
      if (opt) return opt.label;
    }
    return String(this.value);
  }

  selectOption(value: SelectValue): void {
    this.onChange(value);
    this.dropdownOpen = false;
    this.onSelect();
  }

  onBlurDelay(): void {
    setTimeout(() => this.onBlur(), 150);
  }

  @HostListener('document:click', ['$event.target'])
  onClickOutside(target: EventTarget | null): void {
    if (
      this.dropdownOpen &&
      target instanceof HTMLElement &&
      !this.host.nativeElement.contains(target)
    ) {
      this.dropdownOpen = false;
    }
  }
}
