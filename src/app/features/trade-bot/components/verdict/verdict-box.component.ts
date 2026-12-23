import { ChangeDetectionStrategy, Component, computed, input } from '@angular/core';
import { toCheckVm } from '../../models/run/check';
import type { RunCheck } from '../../models/run/run.model';

/** Kết luận của lần chạy: điều kiện trượt nói rõ, điều kiện đạt gập lại. */
@Component({
  selector: 'tb-verdict-box',
  standalone: false,
  changeDetection: ChangeDetectionStrategy.OnPush,
  styles: `
    :host { display: block; min-width: 0; }
    .box { padding: 14px 18px; border: 1px solid var(--app-border); border-radius: 12px; display: grid; gap: 6px; }
    .box--pass { background: var(--app-ok-bg); border-color: var(--app-ok); }
    .box--fail { background: var(--app-bad-bg); border-color: var(--app-bad-border); }
    .title { margin: 0; font-size: 1.0625rem; font-weight: 700; }
    .box--pass .title { color: var(--app-ok-text); }
    .box--fail .title { color: var(--app-bad-text); }
    ul { margin: 0; padding: 0; list-style: none; display: grid; gap: 2px; font-size: 0.9375rem; }
    summary { min-height: 32px; display: flex; align-items: center; cursor: pointer; color: var(--app-text-muted); font-size: 0.8125rem; }
  `,
  template: `
    <section class="box" [class.box--pass]="pass() === true" [class.box--fail]="pass() === false">
      <p class="title">
        {{ (pass() === true ? 'tradeBot.verdict.pass' : pass() === false ? 'tradeBot.verdict.fail' : 'tradeBot.verdict.none') | translateContent }}
        @if (failed().length) { · {{ failed().length }} {{ 'tradeBot.runReport.failedCount' | translateContent }} }
      </p>
      @if (failed().length) {
        <ul class="failed">
          @for (c of failed(); track c.key) {
            <li>✕ {{ c.labelKey | translateContent }} <b>{{ c.valueText }}</b></li>
          }
        </ul>
      }
      @if (passed().length) {
        <details>
          <summary>{{ passed().length }} {{ 'tradeBot.runReport.passedCount' | translateContent }}</summary>
          <ul>
            @for (c of passed(); track c.key) {
              <li>✓ {{ c.labelKey | translateContent }} {{ c.valueText }}</li>
            }
          </ul>
        </details>
      }
    </section>
  `,
})
export class VerdictBoxComponent {
  readonly checks = input.required<readonly RunCheck[]>();
  readonly pass = input<boolean | null>(null);
  private readonly vms = computed(() => this.checks().map(toCheckVm));
  protected readonly failed = computed(() => this.vms().filter((c) => !c.pass));
  protected readonly passed = computed(() => this.vms().filter((c) => c.pass));
}
