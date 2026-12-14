import { ChangeDetectionStrategy, ChangeDetectorRef, Component, DestroyRef, computed, effect, inject, input, output, signal } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { firstValueFrom } from 'rxjs';
import { extractErrorMessage } from '@core/http/error-message';
import { I18nService } from '@core/i18n/i18n.service';
import type { SelectOption } from '@shared/ui/primitives/select/select';
import { interpolate } from '../../../utils/interpolate';
import { SecretsApiService, type SecretOption } from '../../../api/secrets-api.service';
import { ServiceTargetsApiService } from '../../../api/service-targets-api.service';
import type { ServiceCheckResult } from '../../../models/service-target.model';
import { buildServiceTargetForm, toServiceTargetInput } from './service-target.form';

/** Drawer tạo/sửa service. `code` là `null` khi tạo mới; chi tiết được nạp lại mỗi lần mở. */
@Component({
  selector: 'js-service-target-drawer',
  standalone: false,
  changeDetection: ChangeDetectionStrategy.OnPush,
  styleUrl: './service-target-drawer.component.css',
  templateUrl: './service-target-drawer.component.html',
})
export class ServiceTargetDrawerComponent {
  private readonly api = inject(ServiceTargetsApiService);
  private readonly secrets = inject(SecretsApiService);
  private readonly i18n = inject(I18nService);
  private readonly cdr = inject(ChangeDetectorRef);
  private readonly destroyRef = inject(DestroyRef);

  readonly open = input(false);
  readonly code = input<string | null>(null);
  readonly saved = output<void>();
  readonly closed = output<void>();

  protected form = buildServiceTargetForm();
  protected readonly loading = signal(false);
  protected readonly saving = signal(false);
  protected readonly checking = signal(false);
  protected readonly serverError = signal<string | null>(null);
  protected readonly loadError = signal<string | null>(null);
  protected readonly checkResult = signal<ServiceCheckResult | null>(null);
  private readonly secretOptions = signal<readonly SecretOption[]>([]);
  protected readonly editing = computed(() => this.code() !== null);
  protected readonly canCheck = computed(() => this.editing() && !this.loading());
  protected readonly authOptions: SelectOption[] = [
    { label: 'jobScheduler.services.auth.NONE', value: 'NONE' },
    { label: 'jobScheduler.services.auth.SECRET_REF', value: 'SECRET_REF' },
  ];
  protected readonly secretSelectOptions = computed<SelectOption[]>(() => this.secretOptions().map((s) => ({ label: `${s.name || s.code} (${s.code})`, value: s.code })));
  protected readonly title = computed(() => (this.editing() ? 'jobScheduler.services.drawer.editTitle' : 'jobScheduler.services.drawer.addTitle'));

  constructor() {
    effect(() => {
      if (this.open()) this.begin(this.code());
    });
  }

  protected get usesSecret(): boolean {
    return this.form.controls.authType.value === 'SECRET_REF';
  }

  protected checkText(r: ServiceCheckResult): string {
    if (r.ok) return interpolate(this.i18n.t('jobScheduler.services.drawer.checkOk'), { status: r.status ?? 200, ms: r.latencyMs });
    return r.error ?? this.i18n.t('jobScheduler.services.conn.failed');
  }

  protected async save(): Promise<void> {
    this.serverError.set(null);
    this.form.markAllAsTouched();
    if (this.form.invalid || this.saving()) return;
    const input = toServiceTargetInput(this.form.getRawValue());
    this.saving.set(true);
    try {
      await firstValueFrom(this.editing() ? this.api.update(this.code() as string, input) : this.api.create(input));
      this.saved.emit();
    } catch (e) {
      this.serverError.set(extractErrorMessage(e) ?? this.i18n.t('jobScheduler.services.drawer.saveFailed'));
    } finally {
      this.saving.set(false);
      this.cdr.markForCheck();
    }
  }

  protected async runCheck(): Promise<void> {
    const code = this.code();
    if (code === null || this.checking()) return;
    this.checking.set(true);
    try {
      this.checkResult.set(await firstValueFrom(this.api.check(code)));
    } catch (e) {
      this.checkResult.set({ ok: false, status: null, latencyMs: 0, error: extractErrorMessage(e) ?? this.i18n.t('jobScheduler.services.checkFailed') });
    } finally {
      this.checking.set(false);
      this.cdr.markForCheck();
    }
  }

  private begin(code: string | null): void {
    this.serverError.set(null);
    this.loadError.set(null);
    this.checkResult.set(null);
    this.form = buildServiceTargetForm();
    this.secrets.options().pipe(takeUntilDestroyed(this.destroyRef)).subscribe({ next: (o) => this.secretOptions.set(o), error: () => this.secretOptions.set([]) });
    if (code === null) {
      this.cdr.markForCheck();
      return;
    }
    this.loading.set(true);
    this.api.get(code).pipe(takeUntilDestroyed(this.destroyRef)).subscribe({
      next: (row) => {
        this.form = buildServiceTargetForm(row);
        this.loading.set(false);
        this.cdr.markForCheck();
      },
      error: (e: unknown) => {
        this.loadError.set(extractErrorMessage(e) ?? this.i18n.t('jobScheduler.services.loadFailed'));
        this.loading.set(false);
        this.cdr.markForCheck();
      },
    });
  }
}
