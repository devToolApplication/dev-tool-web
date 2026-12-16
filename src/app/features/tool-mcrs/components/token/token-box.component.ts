import { ChangeDetectionStrategy, Component, input, output } from '@angular/core';
import type { TokenAction } from '../../models/token-client.model';
import type { TokenClientId } from '../../models/token-client-status';
import type { TokenBoxVm } from '../../pages/connection/connection.vm';

export type TokenBoxActionName = TokenAction | 'hide';

export interface TokenBoxActionRequest {
  readonly clientId: TokenClientId;
  readonly action: TokenBoxActionName;
}

@Component({
  selector: 'tm-token-box',
  standalone: false,
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './token-box.component.html',
  styleUrl: './token-box.component.css',
})
export class TokenBoxComponent {
  readonly vm = input.required<TokenBoxVm>();
  readonly action = output<TokenBoxActionRequest>();

  protected onAction(action: TokenBoxActionName): void {
    this.action.emit({ clientId: this.vm().clientId, action });
  }
}
