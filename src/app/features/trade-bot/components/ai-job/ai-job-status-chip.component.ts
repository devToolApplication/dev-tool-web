import { ChangeDetectionStrategy, Component, DestroyRef, computed, inject, input, output, signal } from '@angular/core';
import { interval } from 'rxjs';
import { I18nService } from '@core/i18n/i18n.service';
import { formatDuration } from '@shared/utils/date-time';
import type { AiJob } from '../../models/ai-job/ai-job.model';
import { toJobChipVm } from '../../models/ai-job/ai-job.vm';
import { interpolate } from '../../utils/interpolate';

@Component({
  selector: 'tb-ai-job-status-chip',
  standalone: false,
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <app-chip
      [label]="text()"
      [variant]="vm().variant === 'ai' ? 'ai' : vm().variant === 'success' ? 'success' : vm().variant === 'danger' ? 'danger' : vm().variant === 'warning' ? 'warning' : 'muted'"
      [dot]="active()"
      [interactive]="true"
      (chipClick)="open.emit()"
    ></app-chip>
  `,
})
export class AiJobStatusChipComponent {
  private readonly i18n = inject(I18nService);
  private readonly now = signal(Date.now());

  readonly job = input.required<AiJob>();
  readonly open = output<void>();

  protected readonly vm = computed(() => toJobChipVm(this.job()));
  protected readonly active = computed(() => this.job().status === 'QUEUED' || this.job().status === 'RUNNING');
  protected readonly text = computed(() => {
    const vm = this.vm();
    const job = this.job();
    const label = interpolate(this.i18n.t(vm.labelKey), vm.params);
    if (!this.active()) return label;
    const usage = interpolate(this.i18n.t(vm.usageText), vm.params);
    const started = job.startedAt ? Date.parse(job.startedAt) : null;
    const elapsed = started ? ` · ${formatDuration(this.now() - started)}` : '';
    return `${label} · ${usage}${elapsed}`;
  });

  constructor() {
    const sub = interval(1000).subscribe(() => this.active() && this.now.set(Date.now()));
    inject(DestroyRef).onDestroy(() => sub.unsubscribe());
  }
}
