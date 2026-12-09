import { ChangeDetectionStrategy, Component, input, output } from '@angular/core';
import type { AppModule } from '../config/app-modules.config';

@Component({
  selector: 'app-module-rail',
  standalone: false,
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './module-rail.component.html',
  styleUrl: './module-rail.component.css',
})
export class ModuleRailComponent {
  readonly modules = input<readonly AppModule[]>([]);
  readonly activeId = input<string | null>(null);
  readonly orientation = input<'vertical' | 'horizontal'>('vertical');

  readonly pick = output<AppModule>();
}
