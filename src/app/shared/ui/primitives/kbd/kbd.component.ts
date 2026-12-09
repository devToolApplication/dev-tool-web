import { ChangeDetectionStrategy, Component, input } from '@angular/core';

@Component({
  selector: 'app-kbd',
  standalone: false,
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `@for (key of keys(); track $index) {<kbd class="app-kbd">{{ key }}</kbd>}`,
  styleUrl: './kbd.component.css',
})
export class KbdComponent {
  readonly keys = input<readonly string[]>([]);
}
