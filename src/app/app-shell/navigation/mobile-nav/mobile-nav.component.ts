import { ChangeDetectionStrategy, Component, input, model } from '@angular/core';
import type { AppModule } from '../config/app-modules.config';

@Component({
  selector: 'app-mobile-nav',
  standalone: false,
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './mobile-nav.component.html',
})
export class MobileNavComponent {
  readonly open = model(false);
  readonly modules = input<readonly AppModule[]>([]);
  readonly activeModule = input<AppModule | null>(null);
}
