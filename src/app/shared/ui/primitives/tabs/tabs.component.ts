import { Component, ElementRef, EventEmitter, Input, Output, inject } from '@angular/core';

export interface AppTabItem {
  label: string;
  value: string;
  disabled?: boolean;
  count?: number;
  id?: string;
}

@Component({
  selector: 'app-tabs',
  standalone: false,
  templateUrl: './tabs.component.html',
  styleUrl: './tabs.component.css',
})
export class TabsComponent {
  private readonly host = inject<ElementRef<HTMLElement>>(ElementRef);

  @Input() tabs: AppTabItem[] = [];
  @Input() value = '';
  @Input() idPrefix = 'app-tab';

  @Output() valueChange = new EventEmitter<string>();

  tabId(tab: AppTabItem): string {
    return `${this.idPrefix}-${tab.id ?? tab.value}`;
  }

  panelId(tab: AppTabItem): string {
    return `${this.idPrefix}-panel-${tab.id ?? tab.value}`;
  }

  /** Tab nhận tabindex 0: tab đang chọn, hoặc tab đầu khi chưa chọn tab nào. */
  isTabStop(tab: AppTabItem): boolean {
    const hasSelected = this.tabs.some((t) => t.value === this.value && !t.disabled);
    if (hasSelected) {
      return tab.value === this.value;
    }
    return tab === this.tabs.find((t) => !t.disabled);
  }

  onKeydown(event: KeyboardEvent): void {
    const enabled = this.tabs.filter((t) => !t.disabled);
    if (enabled.length === 0) {
      return;
    }
    const currentIndex = enabled.findIndex((t) => this.isFocused(t));
    let next = -1;
    switch (event.key) {
      case 'ArrowRight':
        next = (currentIndex + 1) % enabled.length;
        break;
      case 'ArrowLeft':
        next = (currentIndex - 1 + enabled.length) % enabled.length;
        break;
      case 'Home':
        next = 0;
        break;
      case 'End':
        next = enabled.length - 1;
        break;
      default:
        return;
    }
    event.preventDefault();
    const target = enabled[next];
    this.host.nativeElement.querySelector<HTMLElement>(`[id="${this.tabId(target)}"]`)?.focus();
    this.valueChange.emit(target.value);
  }

  private isFocused(tab: AppTabItem): boolean {
    const el = this.host.nativeElement.querySelector(`[id="${this.tabId(tab)}"]`);
    return el !== null && el === document.activeElement;
  }
}
