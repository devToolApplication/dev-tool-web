import { ChangeDetectionStrategy, Component, computed, input, output } from '@angular/core';
import { SETUP_TIMEFRAMES, type SetupDraft } from '../../../models/setup/setup-draft.model';

const SIDE_OPTIONS = [
  { label: 'tradeBot.setupCreate.side.BUY', value: 'BUY' },
  { label: 'tradeBot.setupCreate.side.SELL', value: 'SELL' },
];

/** Khối "Chung": code, hướng, khung kích hoạt, instrument, hạn tín hiệu. Lá thuần, phát nháp mới qua `draftChange`. */
@Component({
  selector: 'tb-general-panel',
  standalone: false,
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <div class="grid grid-cols-1 gap-4 sm:grid-cols-2">
      <app-input-text label="tradeBot.setupCreate.general.code" [value]="draft().code" [required]="true" (valueChange)="setCode($event ?? '')" />
      <app-select label="tradeBot.setupCreate.general.side" [options]="sideOptions" [value]="draft().side" [required]="true" (valueChange)="setSide($event)" />
      <app-select label="tradeBot.setupCreate.general.timeframe" [options]="timeframeOptions" [value]="draft().triggerTimeframe" [required]="true" (valueChange)="setTimeframe($event)" />
      <app-input-number label="tradeBot.setupCreate.general.expiry" helpText="tradeBot.setupCreate.general.expiryHelp" [required]="true" [min]="1" [step]="1" [value]="draft().signalExpiryBars" (valueChange)="setExpiry($event)" />
      <div class="sm:col-span-2">
        <app-input-multi label="tradeBot.setupCreate.general.instruments" [options]="instrumentChoices()" [value]="selected()" [required]="true" (valueChange)="setInstruments($event ?? [])" />
      </div>
    </div>
  `,
})
export class GeneralPanelComponent {
  readonly draft = input.required<SetupDraft>();
  readonly instrumentOptions = input<readonly { value: string; label: string }[]>([]);
  readonly draftChange = output<SetupDraft>();

  protected readonly sideOptions = SIDE_OPTIONS;
  protected readonly timeframeOptions = SETUP_TIMEFRAMES.map((t) => ({ label: t, value: t }));
  protected readonly selected = computed(() => [...this.draft().instruments]);
  protected readonly instrumentChoices = computed(() => this.instrumentOptions().map((i) => ({ label: i.label, value: i.value })));

  setCode(code: string): void {
    this.emit({ code });
  }
  setSide(v: unknown): void {
    this.emit({ side: v === 'SELL' ? 'SELL' : 'BUY' });
  }
  setTimeframe(v: unknown): void {
    if (typeof v === 'string') this.emit({ triggerTimeframe: v });
  }
  setInstruments(instruments: string[]): void {
    this.emit({ instruments });
  }
  setExpiry(v: number | null): void {
    this.emit({ signalExpiryBars: v });
  }

  private emit(partial: Partial<SetupDraft>): void {
    this.draftChange.emit({ ...this.draft(), ...partial });
  }
}
