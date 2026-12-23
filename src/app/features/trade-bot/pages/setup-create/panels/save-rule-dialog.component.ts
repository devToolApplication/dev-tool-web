import { ChangeDetectionStrategy, Component, computed, input, output, signal } from '@angular/core';

/** Cùng mẫu mã rule với BE (RuleCommandService). */
const RULE_CODE = /^[A-Z][A-Z0-9_]{1,63}$/;

export interface SaveRuleMeta {
  readonly code: string;
  readonly name: string;
  readonly concepts: readonly string[];
}

/** Hộp thoại nhập thông tin để lưu cây điều kiện thành rule: BE yêu cầu code, tên và ít nhất một concept. */
@Component({
  selector: 'tb-save-rule-dialog',
  standalone: false,
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <app-dialog [visible]="visible()" header="tradeBot.setupCreate.saveRule.title" width="480px" (visibleChange)="!$event && cancel.emit()">
      <div class="flex flex-col gap-4">
        <p class="m-0 text-sm text-[var(--app-text-muted)]">{{ 'tradeBot.setupCreate.saveRule.hint' | translateContent }}</p>
        <app-input-text label="tradeBot.setupCreate.saveRule.code" [required]="true" [value]="code()" [invalid]="codeInvalid()" [errorMessage]="codeInvalid() ? ('tradeBot.setupCreate.saveRule.codeInvalid' | translateContent) : undefined" (valueChange)="setCode($event ?? '')" />
        <app-input-text label="tradeBot.setupCreate.saveRule.name" [required]="true" [value]="name()" (valueChange)="setName($event ?? '')" />
        <app-input-text label="tradeBot.setupCreate.saveRule.concepts" helpText="tradeBot.setupCreate.saveRule.conceptsHelp" [required]="true" [value]="concepts()" (valueChange)="setConcepts($event ?? '')" />
        @if (error()) {
          <p class="m-0 text-sm text-[var(--app-control-danger-text)]" role="alert">{{ error() }}</p>
        }
        <div class="flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
          <app-button variant="secondary" label="tradeBot.common.cancel" (buttonClick)="cancel.emit()" />
          <app-button label="tradeBot.setupCreate.saveRule.confirm" [disabled]="!canSubmit()" [loading]="saving()" (buttonClick)="submit()" />
        </div>
      </div>
    </app-dialog>
  `,
})
export class SaveRuleDialogComponent {
  readonly visible = input(false);
  readonly saving = input(false);
  readonly error = input<string | null>(null);
  readonly confirm = output<SaveRuleMeta>();
  readonly cancel = output<void>();

  protected readonly code = signal('');
  protected readonly name = signal('');
  protected readonly concepts = signal('');
  private readonly conceptList = computed(() => this.concepts().split(',').map((c) => c.trim()).filter((c) => c !== ''));
  protected readonly codeInvalid = computed(() => this.code().trim() !== '' && !RULE_CODE.test(this.code().trim()));
  protected readonly canSubmit = computed(() => !!this.code().trim() && !this.codeInvalid() && !!this.name().trim() && this.conceptList().length > 0 && !this.saving());

  setCode(v: string): void {
    this.code.set(v);
  }
  setName(v: string): void {
    this.name.set(v);
  }
  setConcepts(v: string): void {
    this.concepts.set(v);
  }

  submit(): void {
    if (this.canSubmit()) this.confirm.emit({ code: this.code().trim(), name: this.name().trim(), concepts: this.conceptList() });
  }
}
