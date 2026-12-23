import { TestBed } from '@angular/core/testing';
import { describe, expect, it } from 'vitest';
import { SharedModule } from '../../../shared.module';
import { provideSharedTesting } from '../../../testing/shared-test.providers';
import { StatStripComponent } from './stat-strip.component';

describe('StatStripComponent', () => {
  it('mỗi mục hiện nhãn, giá trị, tô theo tone; giá trị null hiện —', async () => {
    await TestBed.configureTestingModule({ imports: [SharedModule], providers: provideSharedTesting() }).compileComponents();
    const f = TestBed.createComponent(StatStripComponent);
    f.componentRef.setInput('items', [{ label: 'A', value: '3 / 4', tone: 'success' }, { label: 'B', value: null }]);
    f.detectChanges();
    const cells = f.nativeElement.querySelectorAll('.stat');
    expect(cells.length).toBe(2);
    expect(cells[0].textContent).toContain('3 / 4');
    expect(cells[0].querySelector('.stat__value--success')).not.toBeNull();
    expect(cells[1].textContent).toContain('—');
  });
});
