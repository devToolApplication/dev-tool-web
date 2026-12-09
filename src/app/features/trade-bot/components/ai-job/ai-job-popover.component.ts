import { ChangeDetectionStrategy, Component, input, output } from '@angular/core';
import { formatDateTime } from '@shared/utils/date-time';
import type { AiJob } from '../../models/ai-job/ai-job.model';
import { TRADE_BOT_ROUTES } from '../../trade-bot.constants';

@Component({
  selector: 'tb-ai-job-popover',
  standalone: false,
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <div class="pop" role="dialog" [attr.aria-label]="'tradeBot.aiJob.popover.title' | translateContent">
      <dl class="pop__list">
        <dt>{{ 'tradeBot.aiJob.popover.type' | translateContent }}</dt>
        <dd>{{ 'tradeBot.aiJob.type.' + job().type | translateContent }}</dd>
        <dt>{{ 'tradeBot.aiJob.popover.createdBy' | translateContent }}</dt>
        <dd>{{ job().createdBy ?? '—' }}</dd>
        <dt>{{ 'tradeBot.aiJob.popover.startedAt' | translateContent }}</dt>
        <dd class="num">{{ startedText() }}</dd>
        <dt>{{ 'tradeBot.aiJob.popover.lastStep' | translateContent }}</dt>
        <dd class="num pop__step">{{ job().lastStep ?? '—' }}</dd>
      </dl>
      <div class="pop__actions">
        @if (canStop()) {
          <app-button
            size="sm"
            variant="destructive-outline"
            label="tradeBot.aiJob.stop"
            (buttonClick)="stop.emit()"
          ></app-button>
        }
        <a class="pop__link" [routerLink]="logLink()" (click)="viewLog.emit()">{{ 'tradeBot.aiJob.popover.viewLog' | translateContent }}</a>
      </div>
    </div>
  `,
  styles: `
    .pop { min-width: 260px; max-width: 320px; padding: 12px; background: var(--app-surface-raised, var(--app-surface)); border: 1px solid var(--app-border); border-radius: 10px; box-shadow: var(--app-shadow-lg); font-size: 13px; }
    .pop__list { display: grid; grid-template-columns: auto 1fr; gap: 4px 12px; margin: 0 0 12px; }
    .pop__list dt { color: var(--app-text-muted); }
    .pop__list dd { margin: 0; overflow-wrap: anywhere; }
    .pop__step { font-family: var(--app-font-mono); font-size: 12px; }
    .pop__actions { display: flex; align-items: center; justify-content: space-between; gap: 8px; }
    .pop__link { color: var(--app-link); text-decoration: underline; }
  `,
})
export class AiJobPopoverComponent {
  readonly job = input.required<AiJob>();
  readonly canStop = input(false);
  readonly stop = output<void>();
  readonly viewLog = output<void>();

  protected startedText(): string {
    return formatDateTime(this.job().startedAt);
  }

  protected logLink(): string {
    return TRADE_BOT_ROUTES.aiJob(this.job().id);
  }
}
