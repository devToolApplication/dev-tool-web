import { ChangeDetectionStrategy, Component, inject } from '@angular/core';
import { TokenUsageStore } from '../../stores/token-usage.store';

@Component({
  selector: 'ai-token-usage-page',
  standalone: false,
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './token-usage.page.html',
  styleUrl: './token-usage.page.css',
})
export class TokenUsagePage {
  readonly store = inject(TokenUsageStore);

  onRefresh(): void {
    throw new Error('not implemented');
  }

  onRangeChange(_range: '7d' | '30d' | { from: string; to: string }): void {
    throw new Error('not implemented');
  }

  onProviderChange(_provider: string | undefined): void {
    throw new Error('not implemented');
  }

  onModelChange(_model: string | undefined): void {
    throw new Error('not implemented');
  }

  downloadCsv(): void {
    throw new Error('not implemented');
  }
}
