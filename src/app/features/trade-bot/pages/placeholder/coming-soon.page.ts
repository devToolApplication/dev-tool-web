import { ChangeDetectionStrategy, Component } from '@angular/core';

@Component({
  selector: 'tb-coming-soon-page',
  standalone: false,
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <app-empty-state
      title="tradeBot.common.comingSoon.title"
      description="tradeBot.common.comingSoon.description"
    ></app-empty-state>
  `,
})
export class TbComingSoonPage {}
