import { ChangeDetectionStrategy, Component, computed, input } from '@angular/core';
import type { AiJob, AiJobCall } from '../../../models/ai-job/ai-job.model';
import { AI_JOB_STATUS_META } from '../../../models/status';
import { TRADE_BOT_ROUTES } from '../../../trade-bot.constants';
import { resultHref } from '../../ai-jobs-list/ai-jobs-list.vm';
import { rejectedOf } from './call-log.component';

/** Cột phải: kết quả job (JSON), link tới đối tượng agent tạo/sửa, các lời gọi bị chặn và 5 job gần đây. */
@Component({
  selector: 'tb-job-result',
  standalone: false,
  changeDetection: ChangeDetectionStrategy.OnPush,
  styleUrl: './job-result.component.css',
  template: `
    <section class="blk" [attr.aria-label]="'tradeBot.aiJobs.result.title' | translateContent">
      <h3 class="t">{{ 'tradeBot.aiJobs.result.title' | translateContent }}</h3>
      @if (job().resultLinks.length > 0) {
        <ul class="links">
          @for (l of links(); track l.ref) {
            <li>
              @if (l.href; as h) {
                <a class="lnk" [routerLink]="h.path" [queryParams]="h.queryParams">{{ l.kind }} · {{ l.ref }}</a>
              } @else {
                <span class="mono">{{ l.kind }} · {{ l.ref }}</span>
              }
            </li>
          }
        </ul>
      } @else {
        <p class="muted">{{ 'tradeBot.aiJobs.result.none' | translateContent }}</p>
      }
      <app-json-viewer [value]="payload()" [collapsed]="true" [showSearch]="false"></app-json-viewer>
    </section>

    @if (rejected().length > 0) {
      <section class="blk blk--bad" [attr.aria-label]="'tradeBot.aiJobs.blocked.title' | translateContent">
        <h3 class="t">{{ 'tradeBot.aiJobs.blocked.title' | translateContent }} ({{ rejected().length }})</h3>
        <ul class="plain">
          @for (c of rejected(); track c.seq) {
            <li><span class="mono">{{ c.method }} {{ c.path }}</span><span class="why">{{ c.rejectedCode }}@if (c.rejectedReason) { · {{ c.rejectedReason }} }</span></li>
          }
        </ul>
      </section>
    }

    @if (recent().length > 0) {
      <section class="blk" [attr.aria-label]="'tradeBot.aiJobs.recent.title' | translateContent">
        <h3 class="t">{{ 'tradeBot.aiJobs.recent.title' | translateContent }}</h3>
        <ul class="plain">
          @for (j of recent(); track j.id) {
            <li><a class="lnk" [routerLink]="jobLink(j.id)">{{ 'tradeBot.aiJob.type.' + j.type | translateContent }} · {{ j.id }}</a> <app-badge size="sm" [label]="statusMeta[j.status].labelKey" [variant]="statusMeta[j.status].variant"></app-badge></li>
          }
        </ul>
      </section>
    }
  `,
})
export class JobResultComponent {
  readonly job = input.required<AiJob>();
  readonly calls = input<readonly AiJobCall[]>([]);
  readonly recent = input<readonly AiJob[]>([]);

  protected readonly statusMeta = AI_JOB_STATUS_META;
  protected readonly rejected = computed(() => rejectedOf(this.calls()));
  protected readonly links = computed(() => this.job().resultLinks.map((l) => ({ ...l, href: resultHref(this.job(), l) })));
  protected readonly payload = computed(() => {
    const j = this.job();
    return { status: j.status, target: j.target, usage: j.usage, limits: j.limits, lastStep: j.lastStep, errorCode: j.errorCode, resultLinks: j.resultLinks };
  });

  protected jobLink(id: string): string {
    return TRADE_BOT_ROUTES.aiJob(id);
  }
}
