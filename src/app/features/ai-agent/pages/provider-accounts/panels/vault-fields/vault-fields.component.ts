import { ChangeDetectionStrategy, Component, input, model } from '@angular/core';

@Component({
  selector: 'aa-vault-fields',
  standalone: false,
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './vault-fields.component.html',
  styleUrl: './vault-fields.component.css',
})
export class VaultFieldsComponent {
  readonly email = input.required<string>();
  readonly totpError = input<string | null>(null);
  readonly password = model('');
  readonly totp = model('');
}
