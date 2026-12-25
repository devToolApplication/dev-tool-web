import { TestBed } from '@angular/core/testing';
import { describe, expect, it, vi } from 'vitest';
import { SharedModule } from '../../../shared.module';
import { provideSharedTesting } from '../../../testing/shared-test.providers';
import { QuickFiltersComponent } from './quick-filters.component';

describe('QuickFiltersComponent', () => {
  it('đánh dấu chip đang chọn và phát id khi bấm chip khác', async () => {
    await TestBed.configureTestingModule({ imports: [SharedModule], providers: provideSharedTesting() }).compileComponents();
    const f = TestBed.createComponent(QuickFiltersComponent);
    f.componentRef.setInput('items', [{ id: 'all', label: 'All' }, { id: 'ai', label: 'AI', count: 3 }]);
    f.componentRef.setInput('value', 'all');
    const picked: string[] = [];
    f.componentInstance.picked.subscribe((v) => picked.push(v));
    f.detectChanges();
    const buttons = f.nativeElement.querySelectorAll('button');
    expect(buttons[0].getAttribute('aria-pressed')).toBe('true');
    expect(buttons[1].textContent).toContain('3');
    buttons[1].click();
    expect(picked).toEqual(['ai']);
  });

  it('disabled thì giữ chip mờ và không phát lựa chọn', async () => {
    await TestBed.configureTestingModule({ imports: [SharedModule], providers: provideSharedTesting() }).compileComponents();
    const f = TestBed.createComponent(QuickFiltersComponent);
    f.componentRef.setInput('items', [{ id: 'all', label: 'All' }, { id: 'genre', label: 'Genre' }]);
    f.componentRef.setInput('disabled', true);
    const picked = vi.fn();
    f.componentInstance.picked.subscribe(picked);
    f.detectChanges();
    const button = f.nativeElement.querySelectorAll('button')[1] as HTMLButtonElement;
    expect(button.getAttribute('aria-disabled')).toBe('true');
    button.click();
    expect(picked).not.toHaveBeenCalled();
  });
});
