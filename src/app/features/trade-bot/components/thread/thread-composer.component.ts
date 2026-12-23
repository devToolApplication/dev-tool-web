import { toStringOrNull, type SelectEmitted } from '../../utils/select-value';
import { ChangeDetectionStrategy, Component, computed, input, output } from '@angular/core';

export interface AnchorOption {
  readonly key: string;
  readonly label: string;
}

@Component({
  selector: 'tb-thread-composer',
  standalone: false,
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <form class="cmp" (submit)="onSubmit($event)" (keydown.escape)="blurActive($event)">
      <div class="cmp__anchor">
        <span class="cmp__k">{{ 'tradeBot.thread.attachTo' | translateContent }}</span>
        <app-chip [label]="anchorLabel()" variant="link"></app-chip>
        @if (anchorOptions().length > 1) {
          <app-select
            class="cmp__sel"
            label="tradeBot.thread.changeAnchor"
            [options]="selectOptions()"
            [value]="anchorKey()"
            (valueChange)="onAnchorChange($event)"
          ></app-select>
        }
      </div>
      <app-input-area
        label="tradeBot.thread.commentLabel"
        placeholder="tradeBot.thread.commentPlaceholder"
        [rows]="3"
        [value]="body()"
        (valueChange)="bodyChange.emit($event ?? '')"
      ></app-input-area>
      <div class="cmp__actions">
        <app-button variant="secondary" size="sm" label="tradeBot.thread.saveDraft" [disabled]="!hasText()" (buttonClick)="saveDraft.emit()"></app-button>
        <app-button variant="secondary" size="sm" label="tradeBot.common.cancel" (buttonClick)="cancel.emit()"></app-button>
        <app-button size="sm" type="submit" label="tradeBot.thread.send" [disabled]="!canSend()" [loading]="saving()"></app-button>
      </div>
      @if (draftSaved()) {
        <p class="cmp__ok" role="status">{{ 'tradeBot.thread.draftSaved' | translateContent }}</p>
      }
      @if (error()) {
        <p class="cmp__err" role="alert">{{ error() }}</p>
      }
    </form>
  `,
  styles: `
    .cmp { display: grid; gap: 8px; padding: 12px; border: 1px solid var(--app-border); border-radius: 10px; background: var(--app-surface); }
    .cmp__anchor { display: flex; flex-wrap: wrap; align-items: center; gap: 8px; }
    .cmp__k { font-size: 12px; color: var(--app-text-muted); }
    .cmp__sel { min-width: 180px; flex: 1; }
    .cmp__actions { display: flex; flex-wrap: wrap; justify-content: flex-end; gap: 8px; }
    .cmp__ok { margin: 0; font-size: 12px; color: var(--app-ok, var(--app-text-muted)); }
    .cmp__err { margin: 0; font-size: 12px; color: var(--app-bad); }
  `,
})
export class ThreadComposerComponent {
  readonly anchorLabel = input.required<string>();
  readonly anchorKey = input('');
  readonly anchorOptions = input<readonly AnchorOption[]>([]);
  readonly body = input('');
  readonly saving = input(false);
  readonly draftSaved = input(false);
  readonly error = input<string | null>(null);

  readonly changeAnchor = output<string>();

  protected onAnchorChange(value: SelectEmitted): void {
    const anchor = toStringOrNull(value);
    if (anchor !== null) this.changeAnchor.emit(anchor);
  }
  readonly bodyChange = output<string>();
  readonly saveDraft = output<void>();
  readonly submit = output<string>();
  readonly cancel = output<void>();

  protected readonly selectOptions = computed(() => this.anchorOptions().map((o) => ({ label: o.label, value: o.key })));
  protected readonly hasText = computed(() => this.body().trim().length > 0);
  protected readonly canSend = computed(() => this.hasText() && !this.saving());

  protected onSubmit(e: Event): void {
    e.preventDefault();
    // Output cũng tên `submit`: để sự kiện DOM nổi lên host thì cha nhận SubmitEvent thay vì chuỗi.
    e.stopPropagation();
    this.send();
  }

  protected send(): void {
    if (this.canSend()) this.submit.emit(this.body().trim());
  }

  /** Esc trong ô nhập chỉ rời ô, không xoá nội dung. */
  protected blurActive(e: Event): void {
    if (e.target instanceof HTMLElement) e.target.blur();
  }
}
