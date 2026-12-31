import { ChangeDetectionStrategy, Component, inject, input, signal } from '@angular/core';
import { PermissionService } from '@core/auth/permission.service';

type CharacterMode = 'ADDRESS' | 'RELATION';

@Component({
  selector: 'nt-voice-tab',
  standalone: false,
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './voice-tab.component.html',
  styleUrl: './voice-tab.component.css',
})
export class VoiceTabComponent {
  readonly novelId = input.required<string>();
  private readonly permissions = inject(PermissionService);
  protected readonly canWrite = this.permissions.has('NOVEL_TRANSLATE_CONFIG_WRITE');

  protected readonly characterMode = signal<CharacterMode>('ADDRESS');
  protected readonly characterOptions = [
    { value: 'ADDRESS', label: 'novelTranslate.context.voice.address' },
    { value: 'RELATION', label: 'novelTranslate.context.voice.relations' },
  ];
}
