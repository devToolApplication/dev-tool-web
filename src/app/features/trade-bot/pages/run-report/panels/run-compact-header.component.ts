import { ChangeDetectionStrategy, Component, computed, input, output } from '@angular/core';
import { formatNumber, formatPercent } from '@shared/utils/number-format';
import type { Run } from '../../../models/run/run.model';

/** Dải 56px dính đỉnh; luôn chiếm chỗ 0px, hiện bằng transform để không nhảy layout. */
@Component({
  selector: 'tb-run-compact-header',
  standalone: false,
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <div class="bar" [class.bar--on]="shown()" [attr.aria-hidden]="shown() ? 'false' : 'true'" [attr.inert]="shown() ? null : ''">
      <span class="bar__name num">{{ run().setupCode }} v{{ run().version }} · {{ run().runId }}</span>
      <tb-verdict-badge [pass]="run().pass" [running]="run().status === 'RUNNING' || run().status === 'QUEUED'" size="sm"></tb-verdict-badge>
      @if (run().summary; as s) {
        <span class="kv"><small>CAGR</small><b class="num">{{ fmtPct(s.cagrPct) }}</b></span>
        <span class="kv" [class.kv--bad]="ddBad()"><small>{{ 'tradeBot.check.maxDrawdownPct' | translateContent }}</small><b class="num">{{ fmtPct(s.maxDrawdownPct) }}</b></span>
        <span class="kv kv--wide"><small>{{ 'tradeBot.check.profitableInstrumentsPct' | translateContent }}</small><b class="num">{{ fmtPct(s.profitableInstrumentsPct) }}</b></span>
        <span class="kv kv--wide"><small>{{ 'tradeBot.check.totalTrades' | translateContent }}</small><b class="num">{{ fmtNum(s.totalTrades) }}</b></span>
      }
      <span class="bar__spacer"></span>
      <app-button variant="secondary" size="sm" label="tradeBot.runReport.discuss" (buttonClick)="discuss.emit()"></app-button>
    </div>
  `,
  styles: `
    :host { display: block; position: sticky; top: 0; z-index: 15; height: 0; }
    .bar {
      display: flex; align-items: center; gap: 12px; height: 56px; padding: 0 16px; overflow: hidden;
      background: var(--app-surface); border-bottom: 1px solid var(--app-border);
      transform: translateY(-100%); opacity: 0; pointer-events: none; transition: transform 160ms ease, opacity 160ms ease;
    }
    .bar--on { transform: translateY(0); opacity: 1; pointer-events: auto; }
    @media (prefers-reduced-motion: reduce) { .bar { transition: none; } }
    .bar__name { font-weight: 650; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; min-width: 0; }
    .bar__spacer { flex: 1; }
    .kv { display: none; flex-direction: column; line-height: 1.15; }
    .kv small { font-size: 10px; color: var(--app-text-muted); white-space: nowrap; }
    .kv b { font-size: 13px; }
    .kv--bad b { color: var(--app-bad); }
    @media (min-width: 640px) { .kv:not(.kv--wide) { display: flex; } }
    @media (min-width: 1024px) { .kv--wide { display: flex; } }
  `,
})
export class RunCompactHeaderComponent {
  readonly run = input.required<Run>();
  readonly shown = input(false);
  readonly discuss = output<void>();
  protected readonly fmtPct = formatPercent;
  protected readonly fmtNum = (v: number | null) => formatNumber(v, 0);
  protected readonly ddBad = computed(() => {
    const c = this.run().checks.find((x) => x.key === 'maxDrawdownPct');
    return !!c && c.value !== null && c.threshold !== null && c.value > c.threshold;
  });
}
