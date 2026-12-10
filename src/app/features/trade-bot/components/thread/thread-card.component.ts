import { ChangeDetectionStrategy, Component, ElementRef, computed, effect, inject, input, output, signal } from '@angular/core';
import { I18nService } from '@core/i18n/i18n.service';
import { formatRelativeTime } from '@shared/utils/date-time';
import type { Anchor, Thread, ThreadMessage } from '../../models/thread/thread.model';
import { anchorLabel } from '../../utils/anchor';
import type { EvidenceTarget } from '../../utils/evidence-navigation';

@Component({
  selector: 'tb-thread-card',
  standalone: false,
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: { '[class.is-selected]': 'selected()', '[attr.aria-current]': "selected() ? 'true' : null", '(click)': 'onClick($event)' },
  template: `
    <header class="head">
      <!-- Lệch rule 2.5 có chủ đích: nút dạng liên kết trong dòng, chưa có biến thể link của app-button (cần mở rộng shared, rule 10.2). -->
      <button type="button" class="anchor" (click)="anchorClick.emit(thread().anchor)">{{ label() }}</button>
      <tb-thread-status-badge [status]="thread().status"></tb-thread-status-badge>
    </header>

    <ol class="msgs">
      @for (m of thread().messages; track m.id) {
        <li class="msg" [class.msg--ai]="m.authorType === 'AI'">
          <p class="msg__who">
            {{ m.authorType === 'AI' ? '✦ ' + ('tradeBot.thread.ai' | translateContent) : ('tradeBot.thread.you' | translateContent) }}
            <span class="msg__time">{{ rel(m) }}</span>
          </p>
          <tb-md-text [source]="m.body"></tb-md-text>
          @if (m.assessment; as a) {
            <tb-ai-assessment [supporting]="a.supported" [opposing]="a.notSupported" [runId]="thread().runId" (navigate)="evidenceNavigate.emit($event)"></tb-ai-assessment>
          }
        </li>
      }
    </ol>

    @if (thread().conclusion) {
      <p class="concl"><strong>{{ 'tradeBot.thread.conclusion' | translateContent }}:</strong> {{ thread().conclusion }}</p>
    }

    @if (canOperate()) {
      <footer class="acts">
        @switch (thread().status) {
          @case ('AWAITING_AI') {
            <tb-ai-job-button type="REPLY_THREADS" [target]="{ threadIds: [thread().id] }" labelKey="tradeBot.thread.sendToAi" [showStopInline]="true"></tb-ai-job-button>
          }
          @case ('AI_REPLIED') {
            @if (replying()) {
              <div class="reply">
                <app-input-area label="tradeBot.thread.replyLabel" [rows]="2" [value]="draft()" (valueChange)="draft.set($event ?? '')"></app-input-area>
                <div class="reply__acts">
                  <app-button variant="secondary" size="sm" label="tradeBot.common.cancel" (buttonClick)="replying.set(false)"></app-button>
                  <app-button size="sm" label="tradeBot.thread.send" [disabled]="!draft().trim()" (buttonClick)="sendReply()"></app-button>
                </div>
              </div>
            } @else {
              <app-button variant="secondary" size="sm" label="tradeBot.thread.reply" (buttonClick)="replying.set(true)"></app-button>
              <app-button size="sm" label="tradeBot.thread.resolve.open" (buttonClick)="resolve.emit()"></app-button>
            }
          }
          @case ('RESOLVED') {
            <app-button variant="secondary" size="sm" label="tradeBot.thread.reopen" (buttonClick)="reopen.emit()"></app-button>
          }
        }
      </footer>
    }
  `,
  styles: `
    :host { display: block; font-size: 13px; padding: 12px; border: 1px solid var(--app-border); border-radius: 10px; background: var(--app-surface); cursor: pointer; scroll-margin: 80px; }
    :host(.is-selected) { border: 2px solid var(--app-primary); padding: 11px; background: var(--app-active-bg, var(--app-surface)); }
    .head { display: flex; align-items: center; justify-content: space-between; gap: 8px; margin-bottom: 8px; }
    .anchor { all: unset; cursor: pointer; font-size: 12px; color: var(--app-link); text-decoration: underline; min-width: 0; overflow-wrap: anywhere; }
    .anchor:focus-visible { outline: 2px solid var(--app-primary); outline-offset: 2px; }
    .msgs { list-style: none; margin: 0; padding: 0; display: grid; gap: 10px; }
    .msg__who { margin: 0 0 2px; font-size: 12px; font-weight: 600; }
    .msg--ai .msg__who { color: var(--app-ai, var(--app-link)); }
    .msg__time { font-weight: 400; color: var(--app-text-muted); margin-left: 6px; }
    .concl { margin: 10px 0 0; font-size: 13px; }
    .acts { display: flex; flex-wrap: wrap; gap: 8px; margin-top: 10px; }
    .reply { width: 100%; display: grid; gap: 8px; }
    .reply__acts { display: flex; justify-content: flex-end; gap: 8px; }
  `,
})
export class ThreadCardComponent {
  private readonly host = inject<ElementRef<HTMLElement>>(ElementRef);
  private readonly i18n = inject(I18nService);
  readonly thread = input.required<Thread>();
  readonly selected = input(false);
  readonly canOperate = input(false);
  /** Nội dung ý review để làm nhãn chỗ gắn. */
  readonly itemText = input<string | null>(null);

  readonly select = output<void>();
  readonly reply = output<string>();
  readonly resolve = output<void>();
  readonly reopen = output<void>();
  readonly anchorClick = output<Anchor>();
  readonly evidenceNavigate = output<EvidenceTarget>();

  protected readonly replying = signal(false);
  protected readonly draft = signal('');
  protected readonly label = computed(() => anchorLabel(this.thread().anchor, (k) => this.i18n.t(k), this.itemText()));

  constructor() {
    effect(() => {
      if (this.selected()) this.host.nativeElement.scrollIntoView?.({ block: 'nearest', behavior: 'smooth' });
    });
  }

  protected rel(m: ThreadMessage): string {
    return formatRelativeTime(m.createdAt);
  }

  protected sendReply(): void {
    const t = this.draft().trim();
    if (!t) return;
    this.reply.emit(t);
    this.draft.set('');
    this.replying.set(false);
  }

  protected onClick(e: MouseEvent): void {
    if ((e.target as Element).closest('a, button, input, textarea')) return;
    this.select.emit();
  }
}
