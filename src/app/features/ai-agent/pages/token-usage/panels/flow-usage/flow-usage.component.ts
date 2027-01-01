import { ChangeDetectionStrategy, Component, inject, input, signal } from '@angular/core';
import { PermissionService } from '@core/auth/permission.service';
import { FlowDiagramApiService } from '../../../../api/flow-diagram-api.service';
import type { FlowOption, PublishedFlowDiagram, TokenUsageReport } from '../../../../models/token-usage.model';
import { TokenUsageStore } from '../../../../stores/token-usage.store';

@Component({
  selector: 'ai-flow-usage',
  standalone: false,
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './flow-usage.component.html',
  styleUrl: './flow-usage.component.css',
})
export class FlowUsageComponent {
  private readonly api = inject(FlowDiagramApiService);
  private readonly permissions = inject(PermissionService);
  private readonly store = inject(TokenUsageStore);
  readonly report = input.required<TokenUsageReport>();
  readonly flows = signal<readonly FlowOption[]>([]);
  readonly selectedFlow = signal<FlowOption | null>(null);
  readonly diagram = signal<PublishedFlowDiagram | null>(null);
  readonly loading = signal(false);
  readonly error = signal<string | null>(null);

  load(): void {
    void this.api;
    void this.permissions;
    void this.store;
    throw new Error('not implemented');
  }

  selectFlow(_key: string): void {
    throw new Error('not implemented');
  }

  retryDiagram(): void {
    throw new Error('not implemented');
  }
}
