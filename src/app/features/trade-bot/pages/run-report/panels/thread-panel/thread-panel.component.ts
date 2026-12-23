import { DestroyRef, ChangeDetectionStrategy, Component, computed, inject, input, output, signal } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { PermissionService } from '@core/auth/permission.service';
import { I18nService } from '@core/i18n/i18n.service';
import type { AnchorOption } from '../../../../components/thread/thread-composer.component';
import type { ReviewItem } from '../../../../models/review/review.model';
import type { ThreadStatus } from '../../../../models/status';
import type { Anchor } from '../../../../models/thread/thread.model';
import { ThreadsStore } from '../../../../stores/threads.store';
import { anchorKey, anchorLabel, anchoredItemId, reviewItemAnchor, runAnchor } from '../../../../utils/anchor';
import type { EvidenceTarget } from '../../../../utils/evidence-navigation';

const MAX_ANCHOR_OPTIONS = 30;

@Component({
  selector: 'tb-thread-panel',
  standalone: false,
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <section class="panel" aria-labelledby="tb-thread-title">
      <h3 id="tb-thread-title" class="panel__h">{{ 'tradeBot.runReport.discuss' | translateContent }} ({{ store.threads().length }})</h3>

      @if (canOperate()) {
        @if (store.composer().open && store.composer().anchor; as anchor) {
          <tb-thread-composer
            [anchorLabel]="labelOf(anchor)"
            [anchorKey]="keyOf(anchor)"
            [anchorOptions]="options()"
            [body]="store.composer().body"
            [saving]="store.isSaving()"
            [draftSaved]="draftSaved()"
            [error]="store.actionError()"
            (changeAnchor)="changeAnchor($event)"
            (bodyChange)="onBody($event)"
            (saveDraft)="saveDraft()"
            (submit)="send($event)"
            (cancel)="store.closeComposer()"
          ></tb-thread-composer>
        } @else {
          <app-button variant="secondary" size="sm" label="tradeBot.thread.newComment" (buttonClick)="store.openComposer(defaultAnchor())"></app-button>
        }
      }

      @if (store.stale()) {
        <app-alert variant="warning" message="tradeBot.common.stale" actionLabel="retry" (action)="reload.emit()"></app-alert>
      }

      <div class="filters" role="group" [attr.aria-label]="'tradeBot.thread.filter' | translateContent">
        <app-chip label="tradeBot.common.all" [count]="store.threads().length" [interactive]="true" [selected]="store.statusFilter() === null" (chipClick)="store.setStatusFilter(null)"></app-chip>
        @for (s of statuses; track s) {
          <app-chip [label]="'tradeBot.threadStatus.' + s" [count]="store.counts()[s]" [interactive]="true" [selected]="store.statusFilter() === s" (chipClick)="store.setStatusFilter(s)"></app-chip>
        }
      </div>

      @if (store.isLoading() && !store.threads().length) {
        <app-skeleton-card></app-skeleton-card>
      } @else if (store.error()) {
        <app-error-state [message]="store.error()!" [compact]="true" retryLabel="retry" (retry)="reload.emit()"></app-error-state>
      } @else if (!store.visibleThreads().length) {
        <app-empty-state size="compact" title="tradeBot.thread.empty.title" description="tradeBot.thread.empty.description"></app-empty-state>
      } @else {
        @for (g of store.groups(); track g.key) {
          <section class="group">
            @for (t of g.threads; track t.id) {
              <tb-thread-card
                [thread]="t"
                [selected]="t.id === store.selectedThreadId()"
                [canOperate]="canOperate()"
                [itemText]="itemText(t.anchor)"
                (select)="selectThread(t.id)"
                (reply)="onReply(t.id, $event)"
                (resolve)="resolving.set(t.id)"
                (reopen)="onReopen(t.id)"
                (anchorClick)="anchorClick.emit($event)"
                (evidenceNavigate)="evidenceNavigate.emit($event)"
              ></tb-thread-card>
            }
          </section>
        }
      }

      @if (canOperate() && store.awaitingCount() > 0) {
        <footer class="foot">
          <span class="foot__t">{{ store.awaitingCount() }} {{ 'tradeBot.thread.awaitingUnsent' | translateContent }}</span>
          <tb-ai-job-button type="REPLY_THREADS" [target]="{ scope: 'ALL_AWAITING' }" labelKey="tradeBot.thread.sendAll" [showStopInline]="true"></tb-ai-job-button>
        </footer>
      }
    </section>

    <tb-resolve-thread-dialog
      [visible]="resolving() !== null"
      [saving]="store.isSaving()"
      [error]="store.actionError()"
      (confirm)="confirmResolve($event)"
      (cancel)="resolving.set(null)"
    ></tb-resolve-thread-dialog>
  `,
  styles: `
    .panel { display: grid; gap: 12px; min-width: 0; }
    .panel__h { margin: 0; font-size: 14px; font-weight: 600; }
    .filters { display: flex; flex-wrap: wrap; gap: 6px; }
    .group { display: grid; gap: 8px; }
    .foot { display: flex; flex-wrap: wrap; align-items: center; justify-content: space-between; gap: 8px; padding-top: 8px; border-top: 1px solid var(--app-border); }
    .foot__t { font-size: 12px; color: var(--app-text-muted); }
  `,
})
export class ThreadPanelComponent {
  protected readonly store = inject(ThreadsStore);
  private readonly permissions = inject(PermissionService);
  private readonly destroyRef = inject(DestroyRef);
  private readonly i18n = inject(I18nService);

  readonly runId = input.required<string>();
  readonly reviewItems = input<readonly ReviewItem[]>([]);
  /** Bản review chứa các ý trên; BE cần khi gắn luồng vào một ý. */
  readonly reviewId = input<string | null>(null);
  /** Ý review đang chọn: dùng làm chỗ gắn mặc định cho comment mới. */
  readonly selectedItemId = input<string | null>(null);

  readonly anchorClick = output<Anchor>();
  readonly evidenceNavigate = output<EvidenceTarget>();
  readonly threadSelected = output<string | null>();
  readonly reload = output<void>();

  protected readonly statuses: readonly ThreadStatus[] = ['AWAITING_AI', 'AI_REPLIED', 'RESOLVED'];
  protected readonly resolving = signal<string | null>(null);
  protected readonly draftSaved = signal(false);
  protected readonly canOperate = computed(() => this.permissions.has('TRADE_BOT_RUNTIME_OPERATE'));

  private readonly anchors = computed(() => {
    const out = new Map<string, Anchor>();
    const run = runAnchor();
    out.set(anchorKey(run), run);
    const cur = this.store.composer().anchor;
    if (cur) out.set(anchorKey(cur), cur);
    for (const i of this.reviewItems().slice(0, MAX_ANCHOR_OPTIONS)) {
      const a = reviewItemAnchor(i.id, this.reviewId());
      out.set(anchorKey(a), a);
    }
    return out;
  });
  protected readonly options = computed<AnchorOption[]>(() => [...this.anchors().entries()].map(([key, a]) => ({ key, label: this.labelOf(a) })));
  protected readonly defaultAnchor = computed<Anchor>(() => (this.selectedItemId() ? reviewItemAnchor(this.selectedItemId() as string, this.reviewId()) : runAnchor()));

  protected keyOf(a: Anchor): string {
    return anchorKey(a);
  }

  protected labelOf(a: Anchor): string {
    return anchorLabel(a, (k) => this.i18n.t(k), this.itemText(a));
  }

  protected itemText(a: Anchor): string | null {
    const id = anchoredItemId(a);
    return id ? (this.reviewItems().find((i) => i.id === id)?.text ?? null) : null;
  }

  protected changeAnchor(key: string): void {
    const a = this.anchors().get(key);
    if (a) this.store.changeComposerAnchor(a);
  }

  protected onBody(body: string): void {
    this.draftSaved.set(false);
    this.store.setComposerBody(body);
  }

  protected saveDraft(): void {
    this.draftSaved.set(this.store.saveDraftNow());
  }

  protected send(body: string): void {
    this.store.submit(body).pipe(takeUntilDestroyed(this.destroyRef)).subscribe();
  }

  protected onReply(id: string, body: string): void {
    this.store.reply(id, body).pipe(takeUntilDestroyed(this.destroyRef)).subscribe();
  }

  protected onReopen(id: string): void {
    this.store.reopen(id).pipe(takeUntilDestroyed(this.destroyRef)).subscribe();
  }

  protected selectThread(id: string): void {
    this.store.selectThread(id);
    this.threadSelected.emit(id);
  }

  protected confirmResolve(conclusion: string): void {
    const id = this.resolving();
    if (id) this.store.resolve(id, conclusion).pipe(takeUntilDestroyed(this.destroyRef)).subscribe((ok) => ok && this.resolving.set(null));
  }
}
