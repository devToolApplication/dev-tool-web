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
    .side { display: block; font-size: 11px; letter-spacing: 0.04em; }
    .side--buy { color: var(--app-ok); }
    .side--sell { color: var(--app-bad); }
  `,
  template: `
    <a class="code" [routerLink]="routes.setup(row().code)">{{ row().code }}</a>
    <span class="side" [class.side--buy]="row().side === 'BUY'" [class.side--sell]="row().side === 'SELL'">
      {{ row().side === 'BUY' ? '▲ ' : '▼ ' }}{{ 'tradeBot.side.' + row().side | translateContent }}
    </span>
  `,
})
export class SetupCodeCellComponent {
  readonly row = input.required<SetupRow>();
  protected readonly routes = TRADE_BOT_ROUTES;
}
