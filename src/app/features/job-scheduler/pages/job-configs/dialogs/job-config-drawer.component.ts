import {
  ChangeDetectionStrategy,
  ChangeDetectorRef,
  Component,
  DestroyRef,
  computed,
  effect,
  inject,
  input,
  output,
  signal,
} from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { firstValueFrom } from 'rxjs';
import { extractErrorMessage } from '@core/http/error-message';
import type { SelectOption } from '@shared/ui/primitives/select/select';
import { JobConfigsApiService } from '../../../api/job-configs-api.service';
import { SecretsApiService } from '../../../api/secrets-api.service';
import type { SecretOption } from '../../../api/secrets-api.service';
import { ServiceTargetsApiService } from '../../../api/service-targets-api.service';
import type { ServiceTargetOption } from '../../../models/service-target.model';
import type { JobConfigRow } from '../../../models/job-config.model';
import { buildJobConfigForm, toJobConfigInput } from './job-config.form';

@Component({
  selector: 'js-job-config-drawer',
  standalone: false,
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './job-config-drawer.component.html',
  styleUrl: './job-config-drawer.component.css',
})
export class JobConfigDrawerComponent {
  private readonly api = inject(JobConfigsApiService);
  private readonly services = inject(ServiceTargetsApiService);
  private readonly secrets = inject(SecretsApiService);
  private readonly cdr = inject(ChangeDetectorRef);
  private readonly destroyRef = inject(DestroyRef);
  private generation = 0;
  private loaded: JobConfigRow | null = null;

  readonly open = input(false);
  readonly code = input<string | null>(null);
  readonly saved = output<void>();
  readonly closed = output<void>();
  protected form = buildJobConfigForm();
  protected readonly loading = signal(false);
  protected readonly saving = signal(false);
  protected readonly serverError = signal<string | null>(null);
  protected readonly loadError = signal<string | null>(null);
  protected readonly optionError = signal<string | null>(null);
  private readonly serviceOptions = signal<readonly ServiceTargetOption[]>([]);
  private readonly secretOptions = signal<readonly SecretOption[]>([]);
  protected readonly editing = computed(() => this.code() !== null);
  protected readonly title = computed(() =>
    this.editing() ? 'jobScheduler.jobs.drawer.editTitle' : 'jobScheduler.jobs.drawer.addTitle',
  );
  protected readonly methodOptions: SelectOption[] = ['GET', 'POST', 'PUT', 'PATCH', 'DELETE'].map(
    (value) => ({ label: value, value }),
  );
  protected readonly targetOptions: SelectOption[] = [
    { label: 'jobScheduler.jobs.target.service', value: 'SERVICE' },
    { label: 'jobScheduler.jobs.target.url', value: 'URL' },
  ];
  protected readonly authOptions: SelectOption[] = [
    { label: 'jobScheduler.jobs.drawer.auth.NONE', value: 'NONE' },
    { label: 'jobScheduler.jobs.drawer.auth.SECRET_REF', value: 'SECRET_REF' },
  ];
  protected readonly serviceSelectOptions = computed<SelectOption[]>(() =>
    this.serviceOptions().map((item) => ({
      label: `${item.name} (${item.code})`,
      value: item.code,
    })),
  );
  protected readonly secretSelectOptions = computed<SelectOption[]>(() =>
    this.secretOptions().map((item) => ({
      label: `${item.name || item.code} (${item.code})`,
      value: item.code,
    })),
  );

  constructor() {
    effect(() => {
      if (this.open()) this.begin(this.code());
    });
  }

  protected async save(): Promise<void> {
    this.serverError.set(null);
    this.form.markAllAsTouched();
    if (this.form.invalid || this.saving() || this.loading()) return;
    const code = this.code();
    const input = toJobConfigInput(this.form, this.loaded);
    this.saving.set(true);
    try {
      await firstValueFrom(code ? this.api.update(code, input) : this.api.create(input));
      this.saved.emit();
    } catch (error) {
      this.serverError.set(extractErrorMessage(error) ?? 'jobScheduler.jobs.drawer.saveFailed');
    } finally {
      this.saving.set(false);
      this.cdr.markForCheck();
    }
  }

  protected reload(): void {
    this.begin(this.code());
  }

  private begin(code: string | null): void {
    const generation = ++this.generation;
    this.serverError.set(null);
    this.loadError.set(null);
    this.optionError.set(null);
    this.form = buildJobConfigForm();
    this.loaded = null;
    this.loading.set(false);
    this.services
      .options()
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe({
        next: (options) => {
          if (generation === this.generation) this.serviceOptions.set(options);
        },
        error: () => {
          if (generation === this.generation) this.optionError.set('jobScheduler.jobs.loadFailed');
        },
      });
    this.secrets
      .options()
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe({
        next: (options) => {
          if (generation === this.generation) this.secretOptions.set(options);
        },
        error: () => {
          if (generation === this.generation) this.optionError.set('jobScheduler.jobs.loadFailed');
        },
      });
    if (!code) return;
    this.loading.set(true);
    this.api
      .get(code)
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe({
        next: (row) => {
          if (generation !== this.generation) return;
          this.form = buildJobConfigForm(row);
          this.loaded = row;
          this.loading.set(false);
          this.cdr.markForCheck();
        },
        error: (error: unknown) => {
          if (generation !== this.generation) return;
          this.loadError.set(extractErrorMessage(error) ?? 'jobScheduler.jobs.loadFailed');
          this.loading.set(false);
          this.cdr.markForCheck();
        },
      });
  }
}
