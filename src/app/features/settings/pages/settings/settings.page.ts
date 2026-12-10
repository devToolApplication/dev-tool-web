import { ChangeDetectionStrategy, Component } from '@angular/core';

/** Cài đặt ứng dụng: ngôn ngữ và giao diện. Mỗi vùng là một panel riêng, lưu tự động. */
@Component({
  selector: 'app-settings-page',
  standalone: false,
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './settings.page.html',
  styleUrl: './settings.page.css',
})
export class SettingsPage {
  protected readonly breadcrumb = [{ label: 'layout.settings' }];
}
