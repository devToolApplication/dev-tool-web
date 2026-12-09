import { ChangeDetectionStrategy, Component, ElementRef, effect, inject, input, output } from '@angular/core';
import type { EvidenceTarget } from '../../../../utils/evidence-navigation';
import type { ReviewItem } from '../../../../models/review/review.model';

@Component({
  selector: 'tb-review-item',
  standalone: false,
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: { '[class.is-selected]': 'selected()', '[attr.aria-current]': "selected() ? 'true' : null", '(click)': 'onClick($event)' },
  template: `
    <div class="head">
      @if (item().change !== 'UNCHANGED') {
        <tb-review-change-tag [change]="item().change"></tb-review-change-tag>
      }
    </div>
    <tb-md-text [source]="item().text"></tb-md-text>
    @if (item().change === 'EDITED' && item().previousText) {
      <p class="prev"><span class="prev__k">{{ 'tradeBot.review.previous' | translateContent }}:</span> <del>{{ item().previousText }}</del></p>
    }
    <div class="foot">
      @for (e of item().evidence; track $index) {
        <tb-evidence-chip [evidence]="e" [runId]="runId()" (navigate)="navigate.emit($event)"></tb-evidence-chip>
      }
      <app-button variant="ghost" size="sm" [label]="commentLabel()" (buttonClick)="comment.emit()"></app-button>
    </div>
  `,
  styles: `
    :host { display: block; padding: 12px 14px; border: 1px solid var(--app-border); border-radius: 10px; background: var(--app-surface); cursor: pointer; scroll-margin: 80px; }
    :host(.is-selected) { border: 2px solid var(--app-primary); padding: 11px 13px; background: var(--app-active-bg, var(--app-surface)); }
    .head:empty { display: none; }
    .head { margin-bottom: 6px; }
    .prev { margin: 6px 0 0; font-size: 12px; color: var(--app-text-muted); }
    .prev__k { font-weight: 600; margin-right: 4px; }
    .foot { display: flex; flex-wrap: wrap; align-items: center; gap: 6px; margin-top: 8px; }
  `,
})
export class ReviewItemComponent {
  private readonly host = inject<ElementRef<HTMLElement>>(ElementRef);
  readonly item = input.required<ReviewItem>();
  readonly runId = input.required<string>();
  readonly selected = input(false);
  readonly threadCount = input(0);
  readonly select = output<void>();
  readonly comment = output<void>();
  readonly navigate = output<EvidenceTarget>();

  constructor() {
    effect(() => {
      if (this.selected()) this.host.nativeElement.scrollIntoView?.({ block: 'center', behavior: 'smooth' });
    });
  }

  protected commentLabel(): string {
    return this.threadCount() > 0 ? `Comment (${this.threadCount()})` : 'Comment';
  }

  protected onClick(e: MouseEvent): void {
    if ((e.target as Element).closest('a, button, input, textarea')) return;
    this.select.emit();
  }
}
