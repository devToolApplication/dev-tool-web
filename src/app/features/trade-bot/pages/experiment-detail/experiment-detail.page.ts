import { ChangeDetectionStrategy, Component, computed, inject } from '@angular/core';
import { toSignal } from '@angular/core/rxjs-interop';
import { ActivatedRoute } from '@angular/router';
import { map } from 'rxjs';
import { effect } from '@angular/core';
import { AiJobsStore } from '../../stores/ai-jobs.store';
import { ExperimentsStore } from '../../stores/experiments.store';
import { TRADE_BOT_ROUTES } from '../../trade-bot.constants';

@Component({
  selector: 'tb-experiment-detail-page',
  standalone: false,
  changeDetection: ChangeDetectionStrategy.OnPush,
  providers: [ExperimentsStore],
  templateUrl: './experiment-detail.page.html',
  styleUrl: './experiment-detail.page.css',
})
export class ExperimentDetailPage {
  protected readonly store = inject(ExperimentsStore);
  protected readonly jobs = inject(AiJobsStore);
  private readonly route = inject(ActivatedRoute);
  protected readonly id = toSignal(this.route.paramMap.pipe(map((p) => p.get('id') ?? '')), { initialValue: this.route.snapshot?.paramMap?.get('id') ?? '' });
  protected readonly job = computed(() => this.jobs.jobById(this.store.detail()?.activeJobId ?? null)());
  protected readonly breadcrumb = computed(() => [
    { label: 'tradeBot.nav.experiments', routerLink: TRADE_BOT_ROUTES.experiments },
    { label: this.store.detail()?.title ?? this.id() },
  ]);

  constructor() {
    effect(() => {
      const id = this.id();
      if (id) this.store.loadDetail(id);
    });
    effect(() => {
      const jobId = this.store.detail()?.activeJobId;
      if (jobId) this.jobs.trackJob(jobId);
    });
  }
}
