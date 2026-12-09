import { ChangeDetectionStrategy, Component, inject } from '@angular/core';
import { ThemeService } from '@core/theme/theme.service';
import type { ThemeMode } from '@core/theme/theme.service';

@Component({
  selector: 'app-theme-switch',
  standalone: false,
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './theme-switch.component.html',
  styleUrl: './theme-switch.component.css',
})
export class ThemeSwitchComponent {
  private readonly theme = inject(ThemeService);

  readonly mode = this.theme.mode;
  readonly options: readonly { mode: ThemeMode; label: string }[] = [
    { mode: 'light', label: 'layout.theme.light' },
    { mode: 'dark', label: 'layout.theme.dark' },
  ];

  select(mode: ThemeMode): void {
    this.theme.setMode(mode);
  }
}
