import { ChangeDetectionStrategy, Component, computed, inject, input, output, signal } from '@angular/core';
import { I18nService } from '@core/i18n/i18n.service';
import { formatRelativeTime } from '@shared/utils/date-time';
import type { Thread } from '../../../models/thread/thread.model';
import { anchorLabel } from '../../../utils/anchor';
import { ASSESSMENT_META, canResolve, canSendToAi, firstComment } from '../discussions.vm';
import type { ThreadGroupVm } from '../discussions.vm';

/** Một nhóm setup: dòng tiêu đề gập được và các luồng (bảng ở desktop, thẻ ở mobile). */
@Component({
  selector: 'tb-thread-group',
  standalone: false,
  changeDetection: ChangeDetectionStrategy.OnPush,
  styleUrl: './thread-group.component.css',
  template: `
    <section class="grp" role="rowgroup" [attr.aria-label]="group().setupCode">
      <header class="grp__head" role="row">
        <!-- Lệch rule 2.5 có chủ đích: nút mở/đóng cả dòng tiêu đề nhóm (disclosure), app-button không có bố cục này. -->
        <button type="button" class="grp__toggle" [attr.aria-expanded]="!collapsed()" (click)="collapsed.set(!collapsed())">
          <span class="grp__chev" aria-hidden="true">{{ collapsed() ? '▸' : '▾' }}</span>
          <span class="grp__name">{{ group().setupCode }}</span>
          <span class="grp__sum">{{ summary() }}</span>
        </button>
      </header>

      @if (!collapsed()) {
        @for (t of group().threads; track t.id) {
          <div class="row" role="row" tabindex="0" [attr.aria-label]="rowLabel(t)" (click)="open.emit(t)" (keydown.enter)="open.emit(t)" (keydown.space)="$event.preventDefault(); open.emit(t)">
            <div class="cell cell--where" role="cell">
              <span class="run">{{ t.runId }}</span>
              <span class="anchor">{{ anchor(t) }}</span>
            </div>
            <div class="cell cell--body" role="cell">
              <p class="first">{{ first(t) }}</p>
              @if (t.aiConclusion; as c) {
                <p class="ai" [class]="'ai ai--' + tone(c.assessment)">
                  <span class="ai__tag">{{ meta(c.assessment).labelKey | translateContent }}</span>
                  {{ c.summary }}
                </p>
              }
            </div>
            <div class="cell cell--status" role="cell"><tb-thread-status-badge [status]="t.status"></tb-thread-status-badge></div>
            <div class="cell cell--time" role="cell">{{ rel(t) }}</div>
            <div class="cell cell--acts" role="cell" (click)="$event.stopPropagation()" (keydown)="$event.stopPropagation()">
              @if (canOperate()) {
                @if (sendable(t)) {
                  <tb-ai-job-button type="REPLY_THREADS" [target]="{ threadIds: [t.id] }" labelKey="tradeBot.thread.sendToAi" [showStopInline]="true"></tb-ai-job-button>
                }
                @if (resolvable(t)) {
                  <app-button variant="secondary" size="sm" label="tradeBot.thread.resolve.open" (buttonClick)="resolve.emit(t)"></app-button>
                }
              }
            </div>
          </div>
        }
      }
    </section>
  `,
})
export class ThreadGroupComponent {
  private readonly i18n = inject(I18nService);

  readonly group = input.required<ThreadGroupVm>();
  readonly canOperate = input(false);

  readonly open = output<Thread>();
  readonly resolve = output<Thread>();

  protected readonly collapsed = signal(false);
  protected readonly summary = computed(() => {
    const g = this.group();
    return Object.entries(g.summaryParams).reduce((acc, [k, v]) => acc.split(`{${k}}`).join(String(v)), this.i18n.t(g.summaryKey));
  });

  protected readonly meta = (a: keyof typeof ASSESSMENT_META) => ASSESSMENT_META[a];
  protected readonly tone = (a: keyof typeof ASSESSMENT_META) => ASSESSMENT_META[a].tone;
  protected readonly first = firstComment;
  protected readonly sendable = (t: Thread): boolean => canSendToAi(t.status);
  protected readonly resolvable = (t: Thread): boolean => canResolve(t.status);

  protected anchor(t: Thread): string {
    return anchorLabel(t.anchor, (k) => this.i18n.t(k));
  }

  protected rel(t: Thread): string {
    return formatRelativeTime(t.updatedAt, new Date(), this.i18n.language());
  }

  protected rowLabel(t: Thread): string {
    return `${t.runId} · ${this.anchor(t)}`;
  }
}
