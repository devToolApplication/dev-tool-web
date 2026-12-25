import { TestBed } from '@angular/core/testing';
import { SharedModule } from '@shared/shared.module';
import { provideSharedTesting } from '@shared/testing/shared-test.providers';
import { describe, expect, it } from 'vitest';
import { ListToolbarComponent } from './list-toolbar.component';

describe('ListToolbarComponent', () => {
  async function create(inputs: Record<string, unknown> = {}) {
    await TestBed.configureTestingModule({ imports: [SharedModule], providers: provideSharedTesting() }).compileComponents();
    const fixture = TestBed.createComponent(ListToolbarComponent);
    for (const [name, value] of Object.entries(inputs)) fixture.componentRef.setInput(name, value);
    fixture.detectChanges();
    return fixture;
  }

  it('có chip thì panel ẩn, bấm Lọc thì hiện', async () => {
    const fixture = await create({ filters: [{ key: 'q', label: 'Search', type: 'text' }], quickFilters: [{ id: 'all', label: 'All' }] });
    const root = fixture.nativeElement as HTMLElement;
    expect(root.querySelector('app-filter-panel')).toBeNull();
    (root.querySelector('[data-action="toggle-filters"] button') as HTMLButtonElement).click();
    fixture.detectChanges();
    expect(root.querySelector('app-filter-panel')).not.toBeNull();
  });

  it('không chip thì panel hiện', async () => {
    const fixture = await create({ filters: [{ key: 'q', label: 'Search', type: 'text' }] });
    expect((fixture.nativeElement as HTMLElement).querySelector('app-filter-panel')).not.toBeNull();
  });

  it('không chip, không filter thì không render gì', async () => {
    const fixture = await create();
    expect((fixture.nativeElement as HTMLElement).querySelector('app-filter-panel, app-quick-filters')).toBeNull();
    expect((fixture.nativeElement as HTMLElement).textContent?.trim()).toBe('');
  });

  it('disabled khoá chip và nút mở bộ lọc', async () => {
    const fixture = await create({ filters: [{ key: 'q', label: 'Search', type: 'text' }], quickFilters: [{ id: 'all', label: 'All' }], disabled: true });
    const root = fixture.nativeElement as HTMLElement;
    expect(root.querySelector('app-quick-filters button')?.getAttribute('aria-disabled')).toBe('true');
    expect(root.querySelector<HTMLButtonElement>('[data-action="toggle-filters"] button')?.disabled).toBe(true);
  });
});
