import {
  ChangeDetectionStrategy,
  Component,
  input,
  linkedSignal,
  output,
} from '@angular/core';
import type { AppModule } from '../config/app-modules.config';

/** Menu một cột: module xổ ra mục con; thu gọn thì mục con hiện khi rê chuột hoặc focus. */
@Component({
  selector: 'app-side-nav',
  standalone: false,
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './side-nav.component.html',
  styleUrl: './side-nav.component.css',
  host: { '[class.side--collapsed]': 'collapsed()' },
})
export class SideNavComponent {
  readonly modules = input.required<readonly AppModule[]>();
  readonly activeId = input<string | null>(null);
  readonly collapsed = input(false);
  /** Đầu cột (logo) và chân cột (nút thu gọn); drawer điện thoại không cần. */
  readonly brand = input(true);
  readonly collapsible = input(false);

  readonly navigate = output<void>();
  readonly collapseToggle = output<void>();

  /** Đổi module theo địa chỉ thì tự xổ module đó. */
  protected readonly expanded = linkedSignal(() => this.activeId());

  protected toggle(id: string): void {
    this.expanded.update((current) => (current === id ? null : id));
  }

  /** Bỏ focus sau khi chọn để bảng nổi đóng lại. */
  protected onPicked(): void {
    (document.activeElement as HTMLElement | null)?.blur();
    this.navigate.emit();
  }
}
