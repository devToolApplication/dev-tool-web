import {
  ChangeDetectionStrategy,
  Component,
  ElementRef,
  computed,
  effect,
  input,
  output,
  signal,
  viewChild,
} from '@angular/core';
import type { CommandItem } from './command-palette.models';

let nextPaletteId = 0;

@Component({
  selector: 'app-command-palette',
  standalone: false,
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './command-palette.component.html',
  styleUrl: './command-palette.component.css',
})
export class CommandPaletteComponent {
  readonly open = input(false);
  readonly items = input<readonly CommandItem[]>([]);
  readonly loading = input(false);
  readonly placeholder = input('shared.commandPalette.placeholder');

  readonly query = output<string>();
  readonly pick = output<CommandItem>();
  readonly closed = output<void>();

  readonly listId = `app-command-list-${nextPaletteId++}`;
  readonly activeIndex = signal(0);
  readonly text = signal('');

  private readonly inputRef = viewChild<ElementRef<HTMLInputElement>>('searchInput');
  private returnFocus: HTMLElement | null = null;

  /** Nhóm theo `group`, giữ thứ tự xuất hiện và chỉ số phẳng để điều hướng bằng phím. */
  readonly groups = computed(() => {
    const result: { name: string; entries: { item: CommandItem; index: number }[] }[] = [];
    this.items().forEach((item, index) => {
      let group = result.find((g) => g.name === item.group);
      if (!group) {
        group = { name: item.group, entries: [] };
        result.push(group);
      }
      group.entries.push({ item, index });
    });
    return result;
  });

  constructor() {
    effect(() => {
      if (this.open()) {
        this.returnFocus = document.activeElement instanceof HTMLElement ? document.activeElement : null;
        queueMicrotask(() => this.inputRef()?.nativeElement.focus());
      } else if (this.returnFocus) {
        this.returnFocus.focus();
        this.returnFocus = null;
      }
    });
    effect(() => {
      // Danh sách đổi → đưa mục đang chọn về đầu (đọc items để theo dõi).
      this.items();
      this.activeIndex.set(0);
    });
  }

  optionId(index: number): string {
    return `${this.listId}-opt-${index}`;
  }

  onInputEvent(event: Event): void {
    if (event.target instanceof HTMLInputElement) this.onInput(event.target.value);
  }

  onInput(value: string): void {
    this.text.set(value);
    this.query.emit(value);
  }

  onKeydown(event: KeyboardEvent): void {
    const count = this.items().length;
    switch (event.key) {
      case 'ArrowDown':
        event.preventDefault();
        if (count) this.activeIndex.set((this.activeIndex() + 1) % count);
        break;
      case 'ArrowUp':
        event.preventDefault();
        if (count) this.activeIndex.set((this.activeIndex() - 1 + count) % count);
        break;
      case 'Enter': {
        event.preventDefault();
        const item = this.items()[this.activeIndex()];
        if (item) this.pick.emit(item);
        break;
      }
      case 'Escape':
        event.preventDefault();
        this.closed.emit();
        break;
    }
  }
}
