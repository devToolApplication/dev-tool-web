import { ChangeDetectionStrategy, Component, ElementRef, afterNextRender, computed, inject, input, output, signal } from '@angular/core';
import { I18nService } from '@core/i18n/i18n.service';
import type { Thread } from '../../../models/thread/thread.model';
import { anchorLabel } from '../../../utils/anchor';
import { TRADE_BOT_ROUTES } from '../../../trade-bot.constants';
import { canResolve, canSendToAi } from '../discussions.vm';

/** Luồng thảo luận toàn màn hình trên mobile: header 56px, nội dung cuộn, ô trả lời ghim đáy. */
@Component({
  selector: 'tb-thread-fullscreen',
  standalone: false,
  changeDetection: ChangeDetectionStrategy.OnPush,
  styleUrl: './thread-fullscreen.component.css',
  host: {
    '(document:keydown.escape)': 'onEscape()',
    '[attr.role]': "embedded() ? 'region' : 'dialog'",
    '[attr.aria-modal]': "embedded() ? null : 'true'",
    '[class.embedded]': 'embedded()',
    '[attr.aria-label]': 'title()',
    tabindex: '-1',
  },
  template: `
    <header class="head">
      @if (!embedded()) {
        <app-button variant="ghost" icon="pi pi-arrow-left" [iconOnly]="true" label="tradeBot.discussions.back" ariaLabel="tradeBot.discussions.back" (buttonClick)="closed.emit()"></app-button>
      }
      <div class="head__txt">
        <h2 class="head__title">{{ title() }}</h2>
        <p class="head__sub">{{ thread().setupCode }} · <a [routerLink]="runLink().path" [queryParams]="runLink().queryParams">{{ thread().runId }}</a></p>
      </div>
      <tb-thread-status-badge [status]="thread().status"></tb-thread-status-badge>
    </header>

    <div class="scroll">
      <tb-thread-card [thread]="thread()" [selected]="false" [canOperate]="false" (evidenceNavigate)="evidenceNavigate.emit($event)"></tb-thread-card>
      @if (canOperate() && resolvable()) {
        <app-button variant="secondary" label="tradeBot.thread.resolve.open" (buttonClick)="resolve.emit()"></app-button>
      }
    </div>

    @if (canOperate() && thread().status !== 'RESOLVED') {
      <footer class="reply">
        <app-input-area label="tradeBot.thread.replyLabel" [rows]="2" [value]="draft()" (valueChange)="draft.set($event ?? '')"></app-input-area>
        @if (error()) {
          <p class="err" role="alert">{{ error() | translateContent }}</p>
        }
        <div class="reply__acts">
          @if (sendable()) {
            <tb-ai-job-button type="REPLY_THREADS" [target]="{ threadIds: [thread().id] }" labelKey="tradeBot.thread.sendToAi" [showStopInline]="true"></tb-ai-job-button>
          }
          <app-button size="lg" label="tradeBot.thread.send" [disabled]="!draft().trim() || saving()" (buttonClick)="send()"></app-button>
        </div>
      </footer>
    }
  `,
})
export class ThreadFullscreenComponent {
  private readonly i18n = inject(I18nService);
  private readonly el = inject<ElementRef<HTMLElement>>(ElementRef);

  readonly thread = input.required<Thread>();
  /** true: khung bên phải trên desktop, không phải hộp thoại toàn màn hình. */
  readonly embedded = input(false);
  readonly canOperate = input(false);
  readonly saving = input(false);
  readonly error = input<string | null>(null);

  readonly closed = output<void>();
  readonly resolve = output<void>();
  readonly replied = output<string>();
  readonly evidenceNavigate = output<unknown>();

  protected readonly draft = signal('');
  protected readonly title = computed(() => anchorLabel(this.thread().anchor, (k) => this.i18n.t(k)));
  protected readonly runLink = computed(() => TRADE_BOT_ROUTES.run(this.thread().runId, { thread: this.thread().id }));
  protected readonly sendable = computed(() => canSendToAi(this.thread().status));
  protected readonly resolvable = computed(() => canResolve(this.thread().status));

  constructor() {
    afterNextRender(() => {
      if (!this.embedded()) this.el.nativeElement.focus();
    });
  }

  protected send(): void {
    const body = this.draft().trim();
    if (!body) return;
    this.replied.emit(body);
    this.draft.set('');
  }

  protected onEscape(): void {
    if (!this.embedded()) this.closed.emit();
  }
}
