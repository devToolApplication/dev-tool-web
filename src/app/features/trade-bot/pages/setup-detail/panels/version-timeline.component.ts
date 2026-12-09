import { ChangeDetectionStrategy, Component, input, output } from '@angular/core';
import { formatDate } from '@shared/utils/date-time';
import { formatPercent } from '@shared/utils/number-format';
import type { TimelineNodeVm } from '../setup-detail.vm';

@Component({
  selector: 'tb-version-timeline',
  standalone: false,
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <ol class="tl">
      @for (n of nodes(); track n.version) {
        <li class="tl__node" [class.tl__node--last]="n.last" [attr.aria-current]="n.current ? 'true' : null">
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
      <button type="button" class="tl__compare" (click)="compare.emit()">{{ 'tradeBot.setupDetail.compareVersions' | translateContent }} →</button>
    }
  `,
  styles: `
    .tl { list-style: none; margin: 0; padding: 0; display: grid; gap: 0; }
    .tl__node { position: relative; padding: 0 0 16px 22px; border-left: 2px solid var(--app-border); margin-left: 5px; }
    .tl__node--last { border-left-color: transparent; padding-bottom: 0; }
    .tl__dot { position: absolute; left: -7px; top: 3px; width: 12px; height: 12px; border-radius: 50%; background: var(--app-surface); border: 2px solid var(--app-border-strong, var(--app-border)); }
    .tl__dot--current { background: var(--app-link); border-color: var(--app-link); }
    .tl__head { display: flex; align-items: center; gap: 8px; }
    .tl__sum { margin: 2px 0; font-size: 13px; }
    .tl__meta { margin: 0; font-size: 12px; color: var(--app-text-muted); }
    .tl__compare { margin-top: 12px; background: none; border: 0; color: var(--app-link); cursor: pointer; padding: 0; font-size: 13px; }
    @media (min-width: 1280px) {
      .tl { grid-auto-flow: column; grid-auto-columns: minmax(0, 1fr); }
      .tl__node { border-left: 0; border-top: 2px solid var(--app-border); padding: 16px 12px 0 0; margin: 0; }
      .tl__node--last { border-top-color: transparent; }
      .tl__dot { left: 0; top: -7px; }
    }
  `,
})
export class VersionTimelineComponent {
  readonly nodes = input.required<readonly TimelineNodeVm[]>();
  readonly compare = output<void>();
  protected fmtDate = formatDate;
  protected pct = (v: number): string => formatPercent(v);
}
