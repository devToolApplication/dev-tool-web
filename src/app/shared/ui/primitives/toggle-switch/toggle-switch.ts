import { Component, Input } from '@angular/core';
import { BaseInput, provideValueAccessor } from '../base-input';

@Component({
  selector: 'app-toggle-switch',
  standalone: false,
  templateUrl: './toggle-switch.html',
  styleUrl: './toggle-switch.css',
  providers: [provideValueAccessor(() => ToggleSwitch)],
})
export class ToggleSwitch extends BaseInput<boolean> {
  /** Chỉ ẩn chữ nhìn thấy (bảng đã có cột tên); `label` vẫn là tên cho trình đọc màn hình. */
  @Input() hideLabel = false;

  constructor() {
    super();
    this.value = false;
  }
}
