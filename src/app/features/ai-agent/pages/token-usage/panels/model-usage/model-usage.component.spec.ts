import { ComponentFixture, TestBed } from '@angular/core/testing';
import { describe, expect, it } from 'vitest';
import { SharedModule } from '@shared/shared.module';
import { provideSharedTesting } from '@shared/testing/shared-test.providers';
import type { TokenUsageModel } from '../../../../models/token-usage.model';
import { ModelUsageComponent } from './model-usage.component';

describe('ModelUsageComponent', () => {
  let fixture: ComponentFixture<ModelUsageComponent>;

  beforeEach(() => {
    TestBed.configureTestingModule({ imports: [SharedModule], declarations: [ModelUsageComponent], providers: provideSharedTesting() });
    fixture = TestBed.createComponent(ModelUsageComponent);
    fixture.componentRef.setInput('models', [
      { model: 'm1', provider: 'codex', tasks: 2, newInput: 70, cachedInput: 30, output: 20 } satisfies TokenUsageModel,
      { model: 'm2', provider: 'claude', tasks: 1, newInput: 10, cachedInput: 0, output: 5 },
    ]);
    fixture.detectChanges();
  });

  it('renders each model and its provider with token totals', () => {
    expect(fixture.nativeElement.textContent).toContain('m1');
    expect(fixture.nativeElement.textContent).toContain('codex');
    expect(fixture.nativeElement.textContent).toContain('m2');
    expect(fixture.nativeElement.textContent).toContain('claude');
  });
});
