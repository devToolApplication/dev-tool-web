import { ChangeDetectionStrategy, Component, computed, input } from '@angular/core';

type Tone = 'ok' | 'danger';

interface Card {
  readonly key: string;
  readonly label: string;
  readonly value: string;
  readonly tone: Tone;
}

/** 3 thẻ đầu trang: tổng service, đang bật, lỗi kết nối (từ các lần kiểm tra trong phiên). */
@Component({
  selector: 'js-service-targets-kpis',
  standalone: false,
  changeDetection: ChangeDetectionStrategy.OnPush,
  styles: `
    :host { display: block; min-width: 0; }
    .grid { display: grid; gap: 12px; grid-template-columns: repeat(1, minmax(0, 1fr)); }
    @media (min-width: 640px) { .grid { grid-template-columns: repeat(3, minmax(0, 1fr)); } }
    .card { padding: 14px 16px; border: 1px solid var(--app-border); border-radius: 12px; background: var(--app-surface); display: grid; gap: 4px; min-width: 0; }
    .card--danger { border-color: var(--app-bad); }
    .label { font-size: 0.75rem; color: var(--app-text-muted); }
    .value { font-size: 1.5rem; font-weight: 600; font-variant-numeric: tabular-nums; }
    .card--danger .value { color: var(--app-bad); }
  `,
  template: `
    <div class="grid" role="list">
      @for (c of cards(); track c.key) {
        <div class="card" role="listitem" [class.card--danger]="c.tone === 'danger'">
          <span class="label">{{ c.label | translateContent }}</span>
          <span class="value">{{ c.value }}</span>
        </div>
      }
    </div>
  `,
})
export class ServiceTargetsKpisComponent {
  readonly total = input(0);
  readonly enabled = input(0);
  readonly issues = input(0);
  protected readonly cards = computed<Card[]>(() => [
    { key: 'total', label: 'jobScheduler.services.kpi.total', value: String(this.total()), tone: 'ok' },
    { key: 'enabled', label: 'jobScheduler.services.kpi.enabled', value: String(this.enabled()), tone: 'ok' },
    { key: 'issues', label: 'jobScheduler.services.kpi.issues', value: String(this.issues()), tone: this.issues() > 0 ? 'danger' : 'ok' },
  ]);
}
