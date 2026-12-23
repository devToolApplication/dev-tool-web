import { ChangeDetectionStrategy, Component, computed, input, output } from '@angular/core';
import { formatDate } from '@shared/utils/date-time';
import { formatPercent } from '@shared/utils/number-format';
import type { TimelineNodeVm } from '../setup-detail.vm';

@Component({
  selector: 'tb-version-timeline',
  standalone: false,
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <ol class="tl">
      @for (n of newestFirst(); track n.version; let last = $last) {
        <li class="tl__node" [class.tl__node--last]="last" [attr.aria-current]="n.current ? 'true' : null">
          <span class="tl__dot" [class.tl__dot--current]="n.current" aria-hidden="true"></span>
          <div class="tl__head">
            <strong class="num">v{{ n.version }}</strong>
            <tb-setup-status-badge [status]="n.status"></tb-setup-status-badge>
          </div>
          <p class="tl__sum">{{ n.changeSummary ?? '—' }}</p>
          <p class="tl__meta num">{{ fmtDate(n.createdAt) }} · {{ n.cagrPct === null ? '—' : 'CAGR ' + pct(n.cagrPct) }}</p>
        </li>
      }
    </ol>
    @if (nodes().length > 1) {
      <app-button variant="secondary" size="sm" label="tradeBot.setupDetail.compareVersions" icon="pi pi-arrow-right" (buttonClick)="compare.emit()"></app-button>
    }
  `,
  styles: `
    .tl { list-style: none; margin: 0 0 12px; padding: 0; display: grid; gap: 0; max-height: 26rem; overflow-y: auto; }
    .tl__node { padding-inline-start: 22px; }
    .tl__node { position: relative; padding: 0 0 16px 22px; border-left: 2px solid var(--app-border); margin-left: 7px; }
    .tl__node--last { border-left-color: transparent; padding-bottom: 0; }
    .tl__dot { position: absolute; left: -7px; z-index: 1; top: 3px; width: 12px; height: 12px; border-radius: 50%; background: var(--app-surface); border: 2px solid var(--app-border-strong, var(--app-border)); }
    .tl__dot--current { background: var(--app-link); border-color: var(--app-link); }
    .tl__head { display: flex; align-items: center; gap: 8px; }
    .tl__sum { margin: 2px 0; font-size: 13px; }
    .tl__meta { margin: 0; font-size: 12px; color: var(--app-text-muted); }
  `,
})
export class VersionTimelineComponent {
  readonly nodes = input.required<readonly TimelineNodeVm[]>();
  readonly compare = output<void>();
  protected readonly newestFirst = computed(() => [...this.nodes()].sort((a, b) => b.version - a.version));
  protected fmtDate = formatDate;
  protected pct = (v: number): string => formatPercent(v);
}
