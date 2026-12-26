import { ChangeDetectionStrategy, Component, inject, OnInit } from '@angular/core';
import { Router } from '@angular/router';
import type { FlowSummaryDto } from '../../models/workflow.dto';
import { WORKFLOW_ROUTES } from '../../workflow.constants';
import { FlowListStore } from './flow-list.store';
import { buildFlowListTableConfig } from './flow-list.vm';

@Component({
  selector: 'wf-flow-list-page',
  standalone: false,
  changeDetection: ChangeDetectionStrategy.OnPush,
  providers: [FlowListStore],
  templateUrl: './flow-list.page.html',
  styleUrl: './flow-list.page.css',
})
export class FlowListPage implements OnInit {
  protected readonly store = inject(FlowListStore);
  private readonly router = inject(Router);
  protected readonly config = buildFlowListTableConfig();

  ngOnInit(): void {
    this.store.load();
  }

  openFlow(flow: FlowSummaryDto): void {
    void this.router.navigate(WORKFLOW_ROUTES.flow(flow.key));
  }
}
