import { TestBed } from '@angular/core/testing';
import { describe, expect, it, vi } from 'vitest';
import { provideSharedTesting } from '@shared/testing/shared-test.providers';
import { AppShellModule } from '../../app-shell.module';
import type { ActionItem } from '@core/notifications/action-items/action-item.model';
import { ActionItemListComponent } from './action-item-list.component';

const item: ActionItem = { id: 'n1', title: 'Novel one', review: 7, done: 25, total: 1622, link: '/novel-translate/novels/n1?status=NEEDS_REVIEW' };

describe('ActionItemListComponent', () => {
  it('shows the novel name, review count, and completed count', () => {
    TestBed.configureTestingModule({ imports: [AppShellModule], providers: provideSharedTesting() });
    const fixture = TestBed.createComponent(ActionItemListComponent);
    fixture.componentInstance.items = [item];
    fixture.detectChanges();
    expect((fixture.nativeElement as HTMLElement).textContent).toContain('Novel one');
    expect((fixture.nativeElement as HTMLElement).textContent).toContain('7 chương cần xem');
    expect((fixture.nativeElement as HTMLElement).textContent).toContain('25 / 1622 đã xong');
  });

  it('emits selected items and retry', () => {
    TestBed.configureTestingModule({ imports: [AppShellModule], providers: provideSharedTesting() });
    const fixture = TestBed.createComponent(ActionItemListComponent);
    const picked = vi.fn();
    fixture.componentInstance.items = [item];
    fixture.componentInstance.picked.subscribe(picked);
    fixture.detectChanges();
    (fixture.nativeElement as HTMLElement).querySelector('button')?.click();
    expect(picked).toHaveBeenCalledWith(item);

    fixture.componentInstance.items = [];
    fixture.componentInstance.error = 'failed';
    const retry = vi.fn();
    fixture.componentInstance.retry.subscribe(retry);
    fixture.detectChanges();
    (fixture.nativeElement as HTMLElement).querySelector<HTMLButtonElement>('app-error-state button')?.click();
    expect(retry).toHaveBeenCalledOnce();
  });
});
