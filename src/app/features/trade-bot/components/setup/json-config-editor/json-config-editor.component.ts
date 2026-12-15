import { toOneOf } from '../../../utils/select-value';
import { ChangeDetectionStrategy, Component, DestroyRef, computed, effect, inject, input, linkedSignal, output, signal } from '@angular/core';
import { Observable, Subject, debounceTime, of, switchMap } from 'rxjs';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import type { ValidationIssue } from '../../../models/setup/setup.model';

type EditorTab = 'json' | 'tree' | 'preview';

export const VALIDATE_DEBOUNCE_MS = 800;

export interface JsonSyntaxError {
  readonly line: number;
  readonly column: number;
  readonly message: string;
}

/** Kiểm cú pháp JSON, trả vị trí lỗi (dòng/cột, đếm từ 1) hoặc `null` khi hợp lệ. */
/** Engine không báo vị trí: tìm tiền tố ngắn nhất mà lỗi không còn là "thiếu phần cuối". */
function locateByPrefix(text: string): number | null {
  for (let i = 1; i <= text.length; i++) {
    try {
      JSON.parse(text.slice(0, i));
    } catch (e) {
      const m = e instanceof Error ? e.message : '';
      if (!/end of JSON|Unexpected end|Unterminated|Expected/i.test(m) || /Unexpected token/.test(m)) return i - 1;
    }
  }
  return null;
}

export function checkJsonSyntax(text: string | null | undefined): JsonSyntaxError | null {
  // Spec chưa tải xong thì chưa có gì để kiểm, tránh ném lỗi trong locateByPrefix.
  if (typeof text !== 'string') return null;
  try {
    JSON.parse(text);
    return null;
  } catch (e) {
    const message = e instanceof Error ? e.message : 'Invalid JSON';
    const pos = /position (\d+)/.exec(message);
    const lc = /line (\d+) column (\d+)/.exec(message);
    let line = 1;
    let column = 1;
    const at = !lc && !pos ? locateByPrefix(text) : null;
    if (at !== null) {
      const lines = text.slice(0, at).split('\n');
      line = lines.length;
      column = lines[lines.length - 1].length + 1;
    } else if (lc) {
      line = Number(lc[1]);
      column = Number(lc[2]);
    } else if (pos) {
      const before = text.slice(0, Number(pos[1]));
      const lines = before.split('\n');
      line = lines.length;
      column = lines[lines.length - 1].length + 1;
    }
    return { line, column, message };
  }
}

@Component({
  selector: 'tb-json-config-editor',
  standalone: false,
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <div class="ed">
      @if (tabs()) {
        <app-tabs [tabs]="tabItems" [value]="tab()" idPrefix="tb-ed-tab" (valueChange)="onTabChange($event)"></app-tabs>
      }
      @if (tabs()) {
        <!-- Luôn render để giữ kết quả xem trước khi chuyển tab; sửa JSON sẽ đánh dấu "đã cũ". -->
        <tb-rule-preview-panel [hidden]="tab() !== 'preview'" [specText]="text()" [target]="previewTarget()"></tb-rule-preview-panel>
      }
      @if (tab() === 'tree') {
        <tb-rule-tree-view [value]="parsed()"></tb-rule-tree-view>
      } @else if (tab() !== 'preview') {
      <app-input-area contentType="json" label="tradeBot.setupDetail.editor.label" [rows]="16" [maxRows]="24" [invalid]="!!syntax()" [value]="text()" (valueChange)="onText($event ?? '')"></app-input-area>
      @if (syntax(); as s) {
        <p class="ed__err" role="alert">{{ 'tradeBot.setupDetail.editor.syntax' | translateContent }} · {{ s.line }}:{{ s.column }} — {{ s.message }}</p>
      } @else if (issues().length) {
        <ul class="ed__errs" role="alert">
          @for (i of issues(); track i.field + i.message) {
            <li><code>{{ i.field }}</code> — {{ i.message }}</li>
          }
        </ul>
      } @else if (dirty()) {
        <p class="ed__ok">{{ 'tradeBot.setupDetail.editor.valid' | translateContent }}</p>
      }
      }
      <div class="ed__actions">
        <app-button variant="secondary" label="tradeBot.setupDetail.editor.reset" [disabled]="!dirty()" (buttonClick)="reset()"></app-button>
        <app-button [label]="saveLabel()" [disabled]="!canSave()" [loading]="saving()" (buttonClick)="submit()"></app-button>
      </div>
    </div>
  `,
  styles: `
    .ed { display: grid; gap: 10px; }
    .ed__err, .ed__errs { margin: 0; padding: 8px 12px; border-radius: 8px; background: var(--app-bad-bg); color: var(--app-bad); font-size: 13px; }
    .ed__errs { padding-left: 28px; }
    .ed__ok { margin: 0; color: var(--app-ok); font-size: 13px; }
    .ed__actions { display: flex; justify-content: flex-end; gap: 8px; }
  `,
})
export class JsonConfigEditorComponent {
  readonly value = input.required<unknown>();
  readonly validate = input<(spec: unknown) => Observable<ValidationIssue[]>>(() => of([]));
  readonly saving = input(false);
  readonly saveLabel = input('tradeBot.setupDetail.editor.save');
  /** Bật 3 tab JSON / Cây / Xem trên chart (màn Thư viện rule). Mặc định chỉ JSON. */
  readonly tabs = input(false);
  readonly previewTarget = input<'rule' | 'setup'>('rule');
  readonly save = output<unknown>();
  readonly dirtyChange = output<boolean>();

  /** Văn bản đang sửa; nạp lại mỗi khi `value` mới tới. */
  protected readonly text = linkedSignal<unknown, string>({ source: this.value, computation: (v) => JSON.stringify(v, null, 2) });
  protected readonly tab = signal<EditorTab>('json');
  protected onTabChange(value: string): void {
    const next = toOneOf(value, ['json', 'tree', 'preview'] as const);
    if (next) this.tab.set(next);
  }

  protected readonly tabItems = [
    { label: 'tradeBot.rules.tab.json', value: 'json' },
    { label: 'tradeBot.rules.tab.tree', value: 'tree' },
    { label: 'tradeBot.rules.tab.preview', value: 'preview' },
  ];
  protected readonly parsed = computed(() => (checkJsonSyntax(this.text()) ? null : JSON.parse(this.text())));
  protected readonly issues = linkedSignal<unknown, readonly ValidationIssue[]>({ source: this.value, computation: () => [] });
  private readonly baseline = computed(() => JSON.stringify(this.value(), null, 2));
  private readonly typed = new Subject<string>();

  protected readonly syntax = computed(() => checkJsonSyntax(this.text()));
  readonly dirty = computed(() => this.text() !== this.baseline());
  protected readonly canSave = computed(() => this.dirty() && !this.syntax() && this.issues().length === 0 && !this.saving());

  constructor() {
    effect(() => this.dirtyChange.emit(this.dirty()));
    this.typed
      .pipe(
        debounceTime(VALIDATE_DEBOUNCE_MS),
        switchMap((t) => {
          if (checkJsonSyntax(t)) return of([] as ValidationIssue[]);
          return this.validate()(JSON.parse(t));
        }),
        takeUntilDestroyed(inject(DestroyRef)),
      )
      .subscribe((issues) => this.issues.set(issues));
  }

  protected onText(t: string): void {
    this.text.set(t);
    this.issues.set([]);
    this.typed.next(t);
  }

  protected reset(): void {
    this.text.set(this.baseline());
    this.issues.set([]);
  }

  protected submit(): void {
    if (this.canSave()) this.save.emit(JSON.parse(this.text()));
  }
}
