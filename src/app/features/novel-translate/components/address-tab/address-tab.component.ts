import { ChangeDetectionStrategy, Component, inject, signal } from '@angular/core';
import { AddressApiService, AddressInput, AddressRow } from '../../api/address-api.service';
import { ContextTab } from '../context-tab';

interface AddressForm extends AddressInput {
  /** null: đang thêm mới. */
  readonly id: string | null;
}

/** Ai xưng gì, gọi ai là gì, từ chương nào. */
@Component({
  selector: 'nt-address-tab',
  standalone: false,
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './address-tab.component.html',
})
export class AddressTabComponent extends ContextTab<AddressRow[]> {
  private readonly api = inject(AddressApiService);

  protected readonly loadFailed = 'novelTranslate.context.address.loadFailed';
  protected readonly rows = signal<readonly AddressRow[]>([]);
  protected readonly form = signal<AddressForm | null>(null);
  protected readonly removing = signal<AddressRow | null>(null);

  protected fetch() {
    return this.api.list(this.novelId());
  }

  protected show(rows: AddressRow[]): void {
    this.rows.set(rows);
  }

  protected add(): void {
    this.open({ id: null, speaker: '', listener: '', selfTerm: '', addressTerm: '', fromChapter: 1 });
  }

  protected edit({ id, speaker, listener, selfTerm, addressTerm, fromChapter }: AddressRow): void {
    this.open({ id, speaker, listener, selfTerm, addressTerm, fromChapter });
  }

  protected patch(field: keyof AddressInput, value: string | number | null): void {
    this.form.update((form) => form && { ...form, [field]: field === 'fromChapter' ? Number(value) : String(value ?? '') });
  }

  protected complete(form: AddressForm): boolean {
    return !!form.speaker.trim() && !!(form.selfTerm.trim() || form.addressTerm.trim()) && form.fromChapter >= 1;
  }

  protected save(): void {
    const form = this.form();
    if (!form || !this.complete(form)) return;
    const row: AddressInput = {
      speaker: form.speaker.trim(),
      listener: form.listener.trim(),
      selfTerm: form.selfTerm.trim(),
      addressTerm: form.addressTerm.trim(),
      fromChapter: form.fromChapter,
    };
    this.run(
      form.id ? this.api.update(this.novelId(), form.id, row) : this.api.create(this.novelId(), row),
      () => this.form.set(null),
    );
  }

  protected askRemove(row: AddressRow): void {
    this.error.set(null);
    this.removing.set(row);
  }

  protected remove(): void {
    const row = this.removing();
    if (row) this.run(this.api.remove(this.novelId(), row.id), () => this.removing.set(null));
  }

  private open(form: AddressForm): void {
    this.error.set(null);
    this.form.set(form);
  }
}
