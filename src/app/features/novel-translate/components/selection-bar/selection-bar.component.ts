import { ChangeDetectionStrategy, Component, input, output } from '@angular/core';

/** Thanh dính dưới màn hình khi đang chọn nhiều mục; nút thao tác được chiếu vào. */
@Component({
  selector: 'nt-selection-bar',
  standalone: false,
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './selection-bar.component.html',
  styleUrl: './selection-bar.component.css',
})
export class SelectionBarComponent {
  readonly title = input.required<string>();
  readonly detail = input('');

  readonly cleared = output<void>();
}
