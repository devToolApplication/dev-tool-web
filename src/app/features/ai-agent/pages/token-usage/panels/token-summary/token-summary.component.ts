import { ChangeDetectionStrategy, Component, input } from '@angular/core';
import type { TokenUsageTotals } from '../../../../models/token-usage.model';

@Component({
  selector: 'ai-token-summary',
  standalone: false,
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './token-summary.component.html',
  styleUrl: './token-summary.component.css',
})
export class TokenSummaryComponent {
  readonly totals = input.required<TokenUsageTotals>();
  readonly today = input<number | null>(null);
}
