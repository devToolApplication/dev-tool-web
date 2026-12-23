import { ChangeDetectionStrategy, Component, computed, input, output } from '@angular/core';
import type { ExitTypes } from '../../../models/setup/exit-types.model';
import type { ExitBlock, SetupDraft } from '../../../models/setup/setup-draft.model';
import { boundsFields, exitFields, setBlockParam, switchExitType } from './exit-form.vm';

type TypedBlock = 'stopLoss' | 'takeProfit';
type Block = TypedBlock | 'timeExit' | 'guards';

/** Khối "Vào/Thoát lệnh": loại và biên của SL/TP/thoát thời gian/guards đọc từ `exit-types`, không hard-code. */
@Component({
  selector: 'tb-exits-panel',
  standalone: false,
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <div class="flex flex-col gap-6">
      @for (s of typed(); track s.block) {
        <section [attr.data-section]="s.block" class="flex flex-col gap-3">
          <h3 class="text-sm font-semibold text-[var(--app-text)]">{{ s.title | translateContent }}</h3>
          @if (issues()[s.block]; as blockError) {
            <p role="alert" class="m-0 text-sm text-[var(--app-control-danger-text)]">{{ blockError | translateContent }}</p>
          }
          <div class="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <app-select [label]="s.title" [options]="s.options" [value]="s.type" [showClear]="true" (valueChange)="setType(s.block, $event)" />
          </div>
          @if (s.fields.length) {
            <div class="grid grid-cols-1 gap-4 sm:grid-cols-2">
              @for (f of s.fields; track f.name) {
                <tb-param-field [field]="f" [serverError]="issues()[s.block + '.' + f.name] ?? null" (valueChange)="setParam(s.block, f.name, $event)" />
              }
            </div>
          }
        </section>
      }
      @for (s of plain(); track s.block) {
        <section [attr.data-section]="s.block" class="flex flex-col gap-3">
          <h3 class="text-sm font-semibold text-[var(--app-text)]">{{ s.title | translateContent }}</h3>
          @if (issues()[s.block]; as blockError) {
            <p role="alert" class="m-0 text-sm text-[var(--app-control-danger-text)]">{{ blockError | translateContent }}</p>
          }
          <div class="grid grid-cols-1 gap-4 sm:grid-cols-2">
            @for (f of s.fields; track f.name) {
              <tb-param-field [field]="f" [serverError]="issues()[s.block + '.' + f.name] ?? null" (valueChange)="setParam(s.block, f.name, $event)" />
            }
          </div>
        </section>
      }
    </div>
  `,
})
export class ExitsPanelComponent {
  readonly draft = input.required<SetupDraft>();
  readonly exitTypes = input.required<ExitTypes>();
  /** Lỗi server theo đường dẫn (`stopLoss.atrMult`). */
  readonly issues = input<Readonly<Record<string, string>>>({});
  readonly draftChange = output<SetupDraft>();

  protected readonly typed = computed(() =>
    (['stopLoss', 'takeProfit'] as const).map((block) => {
      const defs = this.exitTypes()[block];
      const value = this.draft()[block];
      const type = typeof value?.['type'] === 'string' ? (value['type'] as string) : null;
      return {
        block,
        title: `tradeBot.setupCreate.exits.${block}`,
        type,
        options: defs.map((d) => ({ label: d.type, value: d.type })),
        fields: exitFields(defs.find((d) => d.type === type), value),
      };
    }),
  );

  protected readonly plain = computed(() => [
    { block: 'timeExit' as const, title: 'tradeBot.setupCreate.exits.timeExit', fields: boundsFields(this.exitTypes().timeExit.params, this.draft().timeExit) },
    { block: 'guards' as const, title: 'tradeBot.setupCreate.exits.guards', fields: boundsFields(this.exitTypes().guards, this.draft().guards) },
  ]);

  setType(block: TypedBlock, type: unknown): void {
    this.emit(block, switchExitType(this.draft()[block], typeof type === 'string' ? type : null));
  }

  setParam(block: Block, name: string, value: unknown): void {
    this.emit(block, setBlockParam(this.draft()[block], name, value));
  }

  private emit(block: Block, value: ExitBlock | null): void {
    this.draftChange.emit({ ...this.draft(), [block]: value });
  }
}
