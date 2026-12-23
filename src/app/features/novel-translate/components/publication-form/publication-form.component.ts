import { ChangeDetectionStrategy, Component, input, output } from '@angular/core';
import type { FormErrors, PublicationForm } from '../../models/publication.model';

type TextField = 'title' | 'author' | 'summary' | 'coverColor';

/** Ô nhập thông tin truyện trên web đọc. */
@Component({
  selector: 'nt-publication-form',
  standalone: false,
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './publication-form.component.html',
})
export class PublicationFormComponent {
  readonly form = input.required<PublicationForm>();
  readonly errors = input<FormErrors>({});
  readonly disabled = input(false);
  readonly patch = output<Partial<PublicationForm>>();

  protected readonly statuses = ['ONGOING', 'COMPLETED'].map((value) => ({
    value,
    label: `novelTranslate.publish.status.${value}`,
  }));

  protected onText(field: TextField, value: string | null): void {
    this.patch.emit({ [field]: value ?? '' });
  }

  protected onStatus(value: string | number | boolean | null): void {
    if (value === 'ONGOING' || value === 'COMPLETED') this.patch.emit({ status: value });
  }

  protected onRights(value: boolean | null): void {
    this.patch.emit({ rightsCleared: value === true });
  }
}
