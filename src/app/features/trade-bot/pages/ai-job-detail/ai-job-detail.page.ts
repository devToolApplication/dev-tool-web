import { ChangeDetectionStrategy, Component, DestroyRef, computed, effect, inject, signal, untracked } from '@angular/core';
import { takeUntilDestroyed, toSignal } from '@angular/core/rxjs-interop';
import { ActivatedRoute } from '@angular/router';
import { interval, map } from 'rxjs';
import { PermissionService } from '@core/auth/permission.service';
import { AI_JOB_PERMISSION } from '../../models/ai-job/ai-job-target';
import { AiJobLogStore } from '../../stores/ai-job-log.store';
import { TRADE_BOT_ROUTES } from '../../trade-bot.constants';

@Component({
  selector: 'tb-ai-job-detail-page',
  standalone: false,
  changeDetection: ChangeDetectionStrategy.OnPush,
  providers: [AiJobLogStore],
  templateUrl: './ai-job-detail.page.html',
  styleUrl: './ai-job-detail.page.css',
})
export class AiJobDetailPage {
  protected readonly store = inject(AiJobLogStore);
  private readonly route = inject(ActivatedRoute);
  private readonly permissions = inject(PermissionService);

  protected readonly id = toSignal(this.route.paramMap.pipe(map((p) => p.get('id') ?? '')), { initialValue: '' });
  protected readonly now = signal(Date.now());
  protected readonly canStop = computed(() => {
    const j = this.store.job();
    return !!j && this.permissions.has(AI_JOB_PERMISSION[j.type]);
  });
  protected readonly breadcrumb = computed(() => [{ label: 'tradeBot.nav.aiJobs', routerLink: TRADE_BOT_ROUTES.aiJobs }, { label: this.id() }]);

  constructor() {
    effect(() => {
      const id = this.id();
      if (id) untracked(() => this.store.load(id));
    });
    // Đồng hồ thời lượng của job đang chạy.
    interval(1000).pipe(takeUntilDestroyed(inject(DestroyRef))).subscribe(() => this.store.isActive() && this.now.set(Date.now()));
  }

  protected reload(): void {
    this.store.load(this.id());
  }
}
