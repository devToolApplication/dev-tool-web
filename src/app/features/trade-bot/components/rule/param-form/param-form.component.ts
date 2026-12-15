import { ChangeDetectionStrategy, Component, computed, input, output } from '@angular/core';
import type { CatalogEntry } from '../../../models/rule/rule.model';
import { buildParamFields, setParam } from './param-form.vm';

/** Form tham số của một evaluator, sinh từ catalog (không hard-code từng evaluator). */
@Component({
  selector: 'tb-param-form',
  standalone: false,
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <div class="grid grid-cols-1 gap-4 sm:grid-cols-2">
      @for (f of fields(); track f.name) {
        <tb-param-field [field]="f" [serverError]="issues()[f.name] ?? null" (valueChange)="onField(f.name, $event)" />
      }
    </div>
  `,
})
export class ParamFormComponent {
  readonly entry = input.required<CatalogEntry>();
  readonly params = input<Readonly<Record<string, unknown>>>({});
  /** Lỗi server theo tên tham số. */
  readonly issues = input<Readonly<Record<string, string>>>({});
  readonly paramsChange = output<Record<string, unknown>>();

  protected readonly fields = computed(() => buildParamFields(this.entry(), this.params()));

  onField(name: string, value: unknown): void {
    this.paramsChange.emit(setParam(this.params(), name, value));
  }
}
