import { ChangeDetectionStrategy, Component, input, output } from '@angular/core';
import type { TokenBoxActionRequest } from './token-box.component';
import type { TokenClientCardVm } from '../../pages/connection/connection.vm';

@Component({
  selector: 'tm-token-client-card',
  standalone: false,
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './token-client-card.component.html',
  styleUrl: './token-client-card.component.css',
})
export class TokenClientCardComponent {
  readonly vm = input.required<TokenClientCardVm>();
  readonly canViewToken = input(false);
  readonly tokenAction = output<TokenBoxActionRequest>();
}
