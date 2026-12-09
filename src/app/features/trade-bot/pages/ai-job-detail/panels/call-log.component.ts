import { ChangeDetectionStrategy, Component, ElementRef, effect, input, output, untracked, viewChild } from '@angular/core';
import type { TableConfig } from '@shared/ui/patterns/table/table-config.model';
import type { AiJobCall } from '../../../models/ai-job/ai-job.model';

export function buildCallLogConfig(): TableConfig<AiJobCall> {
  return {
    rowKey: (c) => String(c.seq),
    mobileLayout: 'cards',
    rowClass: (c) => (c.rejectedCode ? 'is-danger' : null),
    emptyTitle: 'tradeBot.aiJobs.log.empty',
    columns: [
      { key: 'seq', header: 'tradeBot.aiJobs.log.seq', type: 'number', value: (c) => c.seq, align: 'end', mono: true, width: '0.4fr', hideBelow: 'md' },
      { key: 'at', header: 'tradeBot.aiJobs.log.at', type: 'custom', customTemplateKey: 'at', mono: true, hideBelow: 'md' },
      { key: 'request', header: 'tradeBot.aiJobs.log.request', type: 'custom', customTemplateKey: 'request', width: '2.2fr', mobilePriority: 1 },
      { key: 'summary', header: 'tradeBot.aiJobs.log.summary', type: 'custom', customTemplateKey: 'summary', width: '1.8fr', mobilePriority: 2 },
      { key: 'status', header: 'tradeBot.aiJobs.log.code', type: 'number', value: (c) => c.status, align: 'end', mono: true, mobilePriority: 3, tone: (c) => (c.status >= 400 ? 'danger' : null) },
      { key: 'elapsedMs', header: 'tradeBot.aiJobs.log.ms', type: 'number', value: (c) => `${c.elapsedMs} ms`, align: 'end', mono: true, hideBelow: 'lg' },
    ],
  };
}

/** Bảng lời gọi của agent. Dòng bị chặn tô đỏ kèm lý do; job đang chạy thì tự cuộn theo dòng mới, trừ khi người dùng đã cuộn lên. */
@Component({
  selector: 'tb-call-log',
  standalone: false,
  changeDetection: ChangeDetectionStrategy.OnPush,
  styles: `
    :host { display: block; }
    .scroller { max-height: 28rem; overflow: auto; border-radius: var(--app-radius-lg, 12px); }
    .req { font-family: var(--app-font-mono); font-size: 0.8125rem; overflow-wrap: anywhere; }
    .m { font-weight: 700; margin-inline-end: 0.375rem; }
    .why { display: block; margin-top: 0.125rem; font-size: 0.75rem; color: var(--app-bad-text); }
    .more { display: flex; justify-content: center; padding: 0.75rem; }
  `,
  template: `
    <div #scroller class="scroller" (scroll)="onScroll()">
      <app-table [config]="config" [rows]="calls()" [loading]="loading() && calls().length === 0" [error]="error()" (retry)="retry.emit()">
        <ng-template appTableCell="at" let-row>{{ time(row) }}</ng-template>
        <ng-template appTableCell="request" let-row><span class="req"><span class="m">{{ row.method }}</span>{{ row.path }}</span></ng-template>
        <ng-template appTableCell="summary" let-row>
          {{ row.summary }}
          @if (row.rejectedCode) {
            <span class="why" data-testid="tb-aijob-rejected">{{ row.rejectedCode }}@if (row.rejectedReason) { · {{ row.rejectedReason }} }</span>
          }
        </ng-template>
      </app-table>
    </div>
    @if (hasMore()) {
      <div class="more"><app-button variant="secondary" size="sm" label="tradeBot.aiJobs.log.more" [loading]="loading()" (buttonClick)="loadMore.emit()"></app-button></div>
    }
  `,
})
export class CallLogComponent {
  readonly calls = input<readonly AiJobCall[]>([]);
  readonly loading = input(false);
  readonly error = input<string | null>(null);
  readonly hasMore = input(false);
  /** Job đang chạy: tự cuộn theo dòng mới. */
  readonly live = input(false);

  readonly loadMore = output<void>();
  readonly retry = output<void>();

  protected readonly config = buildCallLogConfig();
  private readonly scroller = viewChild<ElementRef<HTMLElement>>('scroller');
  private stick = true;

  constructor() {
    effect(() => {
      const n = this.calls().length;
      const live = this.live();
      untracked(() => {
        if (n > 0 && live && this.stick) setTimeout(() => this.toBottom());
      });
    });
  }

  protected time(c: AiJobCall): string {
    const d = new Date(c.at);
    return Number.isNaN(d.getTime()) ? c.at : d.toLocaleTimeString('en-GB', { hour12: false });
  }

  protected onScroll(): void {
    const el = this.scroller()?.nativeElement;
    if (el) this.stick = el.scrollHeight - el.scrollTop - el.clientHeight < 24;
  }

  private toBottom(): void {
    const el = this.scroller()?.nativeElement;
    if (el) el.scrollTop = el.scrollHeight;
  }
}

export const hasRejections = (calls: readonly AiJobCall[]): boolean => calls.some((c) => c.rejectedCode !== null);
export const rejectedOf = (calls: readonly AiJobCall[]): readonly AiJobCall[] => calls.filter((c) => c.rejectedCode !== null);
