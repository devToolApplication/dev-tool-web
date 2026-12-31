import { ChangeDetectionStrategy, Component, input } from '@angular/core';

@Component({
  selector: 'nt-voice-tab',
  standalone: false,
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: '',
})
export class VoiceTabComponent {
  readonly novelId = input.required<string>();
}
