import { ChangeDetectionStrategy, Component, input } from '@angular/core';
import type { TokenUsageModel } from '../../../../models/token-usage.model';

@Component({
  selector: 'ai-model-usage',
  standalone: false,
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './model-usage.component.html',
  styleUrl: './model-usage.component.css',
})
export class ModelUsageComponent {
  readonly models = input<readonly TokenUsageModel[]>([]);
}
