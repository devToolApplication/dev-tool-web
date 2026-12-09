import { ChangeDetectionStrategy, Component, computed, input } from '@angular/core';
import { APP_ICON_PATHS } from './app-icon.icons';
import type { AppIconName } from './app-icon.icons';

@Component({
  selector: 'app-icon',
  standalone: false,
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './app-icon.component.html',
  host: { '[style.width.px]': 'size()', '[style.height.px]': 'size()', style: 'display:inline-flex;flex:none' },
})
export class AppIconComponent {
  readonly name = input.required<AppIconName>();
  readonly size = input(20);
  readonly path = computed(() => APP_ICON_PATHS[this.name()]);
}
