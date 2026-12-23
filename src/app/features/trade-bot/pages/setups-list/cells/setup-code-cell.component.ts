import { ChangeDetectionStrategy, Component, input } from '@angular/core';
import type { SetupRow } from '../../../models/setup/setup.model';
import { TRADE_BOT_ROUTES } from '../../../trade-bot.constants';

/** Ô mã setup: liên kết tới chi tiết kèm hướng BUY/SELL. */
@Component({
  selector: 'tb-setup-code-cell',
  standalone: false,
  changeDetection: ChangeDetectionStrategy.OnPush,
  styles: `
    .code { font-weight: 600; color: var(--app-link); text-decoration: none; }
    .code:hover { text-decoration: underline; }
    .side { display: flex; flex-wrap: wrap; align-items: center; gap: 6px; margin-top: 2px; color: var(--app-text-muted); font-size: 0.8125rem; }
    .code { font-size: 0.9375rem; overflow-wrap: anywhere; }
  `,
  template: `
    <a class="code" [routerLink]="routes.setup(row().code)">{{ row().code }}</a>
    <span class="side" [class.side--buy]="row().side === 'BUY'" [class.side--sell]="row().side === 'SELL'">
      {{ 'tradeBot.side.' + row().side | translateContent }} · v{{ row().approvedVersion ?? row().latestVersion }}
      @if (row().status !== 'APPROVED') {
        <tb-setup-status-badge [status]="row().status"></tb-setup-status-badge>
      }
    </span>
  `,
})
export class SetupCodeCellComponent {
  readonly row = input.required<SetupRow>();
  protected readonly routes = TRADE_BOT_ROUTES;
}
