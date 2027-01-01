import { ChangeDetectionStrategy, Component, input } from '@angular/core';

@Component({
  selector: 'nt-story-tab',
  standalone: false,
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './story-tab.component.html',
  styleUrl: './story-tab.component.css',
})
export class StoryTabComponent {
  readonly novelId = input.required<string>();
  readonly defaultTitle = input('');
  readonly defaultAuthor = input('');

}
