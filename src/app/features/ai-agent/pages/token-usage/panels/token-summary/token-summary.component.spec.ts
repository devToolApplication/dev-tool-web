import { ComponentFixture, TestBed } from '@angular/core/testing';
import { describe, expect, it } from 'vitest';
import { SharedModule } from '@shared/shared.module';
import { provideSharedTesting } from '@shared/testing/shared-test.providers';
import type { TokenUsageTotals } from '../../../../models/token-usage.model';
import { TokenSummaryComponent } from './token-summary.component';

describe('TokenSummaryComponent', () => {
  let fixture: ComponentFixture<TokenSummaryComponent>;

  beforeEach(() => {
    TestBed.configureTestingModule({ imports: [SharedModule], declarations: [TokenSummaryComponent], providers: provideSharedTesting() });
    fixture = TestBed.createComponent(TokenSummaryComponent);
    fixture.componentRef.setInput('totals', { newInput: 70, cachedInput: 30, output: 20, total: 120, tasks: 3 } satisfies TokenUsageTotals);
    fixture.componentRef.setInput('today', 42);
    fixture.detectChanges();
  });

  it('renders four summary metrics and today total when present', () => {
    expect(fixture.nativeElement.querySelectorAll('app-card')).toHaveLength(4);
    expect(fixture.nativeElement.textContent).toContain('120');
    expect(fixture.nativeElement.textContent).toContain('42');
  });

  it('omits today total when the selected range excludes today', () => {
    fixture.componentRef.setInput('today', null);
    fixture.detectChanges();

    expect(fixture.nativeElement.querySelector('[data-summary="today"]')).toBeNull();
  });
});
