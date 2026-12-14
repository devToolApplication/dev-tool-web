import type { OnChanges, SimpleChanges } from '@angular/core';
import { Component, EventEmitter, Input, Output } from '@angular/core';
import { BaseInput, provideValueAccessor } from '../base-input';
import type { SelectOption } from '../select/select';

@Component({
  selector: 'app-auto-complete',
  standalone: false,
  templateUrl: './auto-complete.html',
  styleUrl: './auto-complete.css',
  providers: [provideValueAccessor(() => AutoComplete)],
})
export class AutoComplete extends BaseInput<string> implements OnChanges {
  @Input() options: SelectOption[] = [];
  @Output() enterPress = new EventEmitter<void>();

  suggestions: string[] = [];
  dropdownOpen = false;

  /** Danh sách đổi khi đang mở (kết quả tìm từ máy chủ về trễ): tính lại gợi ý theo giá trị đang gõ. */
  ngOnChanges(changes: SimpleChanges): void {
    const change = changes['options'];
    if (change && !change.firstChange && this.dropdownOpen) {
      this.onSearch(String(this.value ?? ''));
    }
  }

  get enableTypeahead(): boolean {
    return this.options.length > 0;
  }

  onSearch(query: string): void {
    const normalizedQuery = (query || '').trim();
    const keyword = normalizedQuery.toLowerCase();
    const optionSuggestions = this.options
      .map((option) => String(option.value ?? option.label ?? '').trim())
      .filter(Boolean)
      .filter((item, index, items) => items.indexOf(item) === index)
      .filter((item) => !keyword || item.toLowerCase().includes(keyword));

    this.suggestions = normalizedQuery
      ? [normalizedQuery, ...optionSuggestions.filter((item) => item !== normalizedQuery)]
      : optionSuggestions;
    this.dropdownOpen = this.suggestions.length > 0;
  }

  onInput(value: string): void {
    this.onChange(value ?? '');
    this.onSearch(value);
  }

  onEnter(event: Event): void {
    event.preventDefault();
    this.dropdownOpen = false;
    this.enterPress.emit();
  }

  override onBlur(): void {
    setTimeout(() => {
      this.dropdownOpen = false;
    }, 150);
    super.onBlur();
  }
}
