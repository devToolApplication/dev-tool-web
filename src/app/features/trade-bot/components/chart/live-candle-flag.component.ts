import { ChangeDetectionStrategy, Component, input } from '@angular/core';

/** Cờ trạng thái nến realtime: đang chạy (xanh) hoặc dữ liệu chậm (cảnh báo). Thuần hiển thị. */
@Component({
  selector: 'tb-live-candle-flag',
  standalone: false,
  changeDetection: ChangeDetectionStrategy.OnPush,
  styles: `
    :host { display: inline-flex; }
    .flag { display: inline-flex; align-items: center; gap: 6px; font-size: 0.75rem; color: var(--app-text-muted); }
    .flag i { width: 8px; height: 8px; border-radius: 50%; background: var(--app-ok, #16a34a); }
    .flag--stale { color: var(--app-warn, #b45309); }
    .flag--stale i { background: var(--app-warn, #d97706); }
    @media (prefers-reduced-motion: no-preference) { .flag:not(.flag--stale) i { animation: pulse 1.6s ease-in-out infinite; } }
    @keyframes pulse { 50% { opacity: 0.35; } }
  `,
  template: `
    @if (on()) {
      <span class="flag" [class.flag--stale]="stale()" role="status">
        <i aria-hidden="true"></i>
        {{ (stale() ? 'tradeBot.chart.liveStale' : 'tradeBot.chart.liveRunning') | translateContent }}
      </span>
    }
  `,
})
export class LiveCandleFlagComponent {
  readonly on = input(false);
  readonly stale = input(false);
}
