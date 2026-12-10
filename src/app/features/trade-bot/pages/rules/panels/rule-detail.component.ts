import { ChangeDetectionStrategy, Component, input, output, signal } from '@angular/core';
import { of } from 'rxjs';
import type { Observable } from 'rxjs';
import type { Rule, RuleVersion } from '../../../models/rule/rule.model';
import type { ValidationIssue } from '../../../models/setup/setup.model';

/** Chi tiết một rule: thông tin, các phiên bản, trình sửa JSON/Cây/Xem trên chart. */
@Component({
  selector: 'tb-rule-detail',
  standalone: false,
  changeDetection: ChangeDetectionStrategy.OnPush,
  styles: `
    :host { display: block; min-width: 0; }
    .card { padding: 16px; border: 1px solid var(--app-border); border-radius: 12px; background: var(--app-surface); display: grid; gap: 12px; min-width: 0; }
    .head { display: flex; flex-wrap: wrap; gap: 8px; align-items: center; justify-content: space-between; }
    h3 { margin: 0; font-family: ui-monospace, monospace; font-size: 1.0625rem; overflow-wrap: anywhere; }
    .sub { margin: 0; font-size: 0.8125rem; color: var(--app-text-muted); }
    .tags { display: flex; flex-wrap: wrap; gap: 4px; }
    .vers { display: flex; flex-wrap: wrap; gap: 8px; align-items: center; font-size: 0.8125rem; }
    .err { margin: 0; padding: 8px 12px; border-radius: 8px; background: var(--app-bad-bg); color: var(--app-bad); font-size: 13px; }
    .actions { display: flex; flex-wrap: wrap; gap: 8px; }
  `,
  template: `
    @if (error()) {
      <app-error-state [message]="error()!" retryLabel="retry" (retry)="retry.emit()"></app-error-state>
    } @else if (loading() || !rule()) {
      <app-skeleton-card></app-skeleton-card>
    } @else {
      @let r = rule()!;
      <section class="card">
        <div class="head">
          <h3>{{ r.code }}</h3>
          <span class="actions">
            @if (canWrite() && r.status !== 'ACTIVE') {
              <app-button variant="secondary" label="tradeBot.rules.activate" [loading]="saving()" (buttonClick)="activate.emit({ code: r.code, version: r.version })"></app-button>
            }
            @if (!canWrite()) {
              <app-button variant="secondary" icon="pi pi-chart-line" label="tradeBot.rules.openPreview" (buttonClick)="preview.emit(r.code)"></app-button>
            }
          </span>
        </div>
        <p class="sub">{{ r.name }} · {{ r.evaluator }} · v{{ r.version }} · {{ r.setupCount }} {{ 'tradeBot.rules.setupsUsing' | translateContent }}</p>
        <span class="tags">
          <app-chip [label]="'tradeBot.rules.status.' + r.status | translateContent" [variant]="r.status === 'ACTIVE' ? 'success' : r.status === 'DRAFT' ? 'warning' : 'muted'"></app-chip>
          @for (c of r.concepts; track c) {
            <app-chip [label]="c" variant="muted"></app-chip>
          }
        </span>
        @if (versions().length) {
          <div class="vers">
            <strong>{{ 'tradeBot.rules.versions' | translateContent }}:</strong>
            @for (v of versions(); track v.version) {
              <app-chip [label]="'v' + v.version" [variant]="v.status === 'ACTIVE' ? 'success' : v.status === 'DRAFT' ? 'warning' : 'muted'"></app-chip>
            }
          </div>
        }
        @if (actionError()) {
          <p class="err" role="alert">{{ actionError() }}</p>
        }
        @if (canWrite()) {
          <tb-json-config-editor [value]="r.spec" [validate]="validate()" [saving]="saving()" [tabs]="true" previewTarget="rule" (save)="save.emit($event)" (dirtyChange)="dirty.set($event)"></tb-json-config-editor>
        } @else {
          <app-json-viewer [value]="r.spec"></app-json-viewer>
        }
      </section>
    }
  `,
})
export class RuleDetailComponent {
  readonly rule = input<Rule | null>(null);
  readonly versions = input<readonly RuleVersion[]>([]);
  readonly loading = input(false);
  readonly error = input<string | null>(null);
  readonly canWrite = input(false);
  readonly saving = input(false);
  readonly actionError = input<string | null>(null);
  readonly validate = input<(spec: unknown) => Observable<ValidationIssue[]>>(() => of([]));
  readonly save = output<unknown>();
  readonly activate = output<{ code: string; version: number }>();
  readonly retry = output<void>();
  readonly preview = output<string>();
  protected readonly dirty = signal(false);
}
