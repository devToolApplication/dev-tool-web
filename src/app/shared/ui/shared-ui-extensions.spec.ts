import { BreakpointObserver } from '@angular/cdk/layout';
import { TestBed } from '@angular/core/testing';
import { SharedModule } from '@shared/shared.module';
import { provideSharedTesting } from '@shared/testing/shared-test.providers';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { BadgeComponent } from './data-display/badge/badge.component';
import { SummaryMetricCardComponent } from './data-display/summary-metric-card/summary-metric-card.component';
import { FilterPanelComponent } from './layout/filter-panel/filter-panel.component';
import { DrawerComponent } from './overlay/drawer/drawer.component';
import { Button } from './primitives/button/button';
import { TabsComponent } from './primitives/tabs/tabs.component';

beforeEach(async () => {
  await TestBed.configureTestingModule({
    imports: [SharedModule],
    providers: provideSharedTesting(),
  }).compileComponents();
});

describe('Button extensions', () => {
  it('variant ai có lớp app-button--ai; pressed → aria-pressed', () => {
    const f = TestBed.createComponent(Button);
    f.componentInstance.label = 'Phân tích';
    f.componentInstance.variant = 'ai';
    f.componentInstance.pressed = true;
    f.componentInstance.shortcut = 'Ctrl+K';
    f.detectChanges();
    const btn = f.nativeElement.querySelector('button') as HTMLButtonElement;
    expect(btn.classList.contains('app-button--ai')).toBe(true);
    expect(btn.getAttribute('aria-pressed')).toBe('true');
    expect(f.nativeElement.querySelectorAll('kbd').length).toBe(2);
  });

  it('không có pressed → không có aria-pressed', () => {
    const f = TestBed.createComponent(Button);
    f.componentInstance.label = 'x';
    f.detectChanges();
    expect(f.nativeElement.querySelector('button').hasAttribute('aria-pressed')).toBe(false);
  });
});

describe('Badge extensions', () => {
  it('dot → chấm aria-hidden; variant ai/neutral hợp lệ', () => {
    const f = TestBed.createComponent(BadgeComponent);
    f.componentInstance.label = 'AI';
    f.componentInstance.variant = 'ai';
    f.componentInstance.dot = true;
    f.detectChanges();
    const dot = f.nativeElement.querySelector('.app-badge__dot');
    expect(dot?.getAttribute('aria-hidden')).toBe('true');
    expect(f.nativeElement.querySelector('.app-badge--ai')).not.toBeNull();
  });
});

describe('Tabs a11y', () => {
  it('phím → chuyển tab kế; count hiển thị; tab disabled có aria-disabled', () => {
    const f = TestBed.createComponent(TabsComponent);
    const c = f.componentInstance;
    c.tabs = [
      { label: 'A', value: 'a', count: 312 },
      { label: 'B', value: 'b', disabled: true },
      { label: 'C', value: 'c' },
    ];
    c.value = 'a';
    document.body.appendChild(f.nativeElement);
    f.detectChanges();
    const emitted: string[] = [];
    c.valueChange.subscribe((v) => emitted.push(v));
    const tabs = f.nativeElement.querySelectorAll('[role=tab]') as NodeListOf<HTMLElement>;
    expect(tabs[0].textContent).toContain('312');
    expect(tabs[1].getAttribute('aria-disabled')).toBe('true');
    expect(tabs[0].getAttribute('tabindex')).toBe('0');
    expect(tabs[2].getAttribute('tabindex')).toBe('-1');
    tabs[0].focus();
    tabs[0].dispatchEvent(new KeyboardEvent('keydown', { key: 'ArrowRight', bubbles: true }));
    expect(emitted).toEqual(['c']);
    expect(document.activeElement).toBe(tabs[2]);
    f.nativeElement.remove();
  });
});

describe('Drawer extensions', () => {
  it('modal=false → không có backdrop; wide có lớp riêng; aria-labelledby trỏ tiêu đề', () => {
    const f = TestBed.createComponent(DrawerComponent);
    const c = f.componentInstance;
    c.title = 'Chi tiết';
    c.modal = false;
    c.size = 'wide';
    c.open = true;
    f.detectChanges();
    c.ngOnChanges({ open: { currentValue: true, previousValue: false, firstChange: true, isFirstChange: () => true } });
    f.detectChanges();
    const panel = document.querySelector('.app-drawer__panel') as HTMLElement;
    expect(panel).not.toBeNull();
    expect(document.querySelector('.app-drawer__backdrop')).toBeNull();
    expect(panel.classList.contains('app-drawer__panel--wide')).toBe(true);
    expect(panel.getAttribute('aria-labelledby')).toBe(c.titleId);
    expect(document.getElementById(c.titleId)?.textContent).toContain('Chi tiết');
    c.close();
  });
});

describe('FilterPanel extensions', () => {
  beforeEach(() => vi.useFakeTimers());
  afterEach(() => vi.useRealTimers());

  it('mode=auto → không có nút Áp dụng; đổi giá trị phát apply sau debounce', () => {
    const f = TestBed.createComponent(FilterPanelComponent);
    const c = f.componentInstance;
    c.mode = 'auto';
    c.searchDebounceMs = 200;
    c.filters = [{ key: 'q', label: 'Tìm', type: 'text' }];
    f.detectChanges();
    expect(f.nativeElement.querySelector('.filter-panel__actions app-button')).toBeNull();
    const applied: Record<string, unknown>[] = [];
    c.apply.subscribe((v) => applied.push(v));
    c.setValue('q', 'btc');
    vi.advanceTimersByTime(199);
    expect(applied.length).toBe(0);
    vi.advanceTimersByTime(2);
    expect(applied).toEqual([{ q: 'btc' }]);
  });

  it('chip-toggle: bấm chip chọn rồi bỏ chọn', () => {
    const f = TestBed.createComponent(FilterPanelComponent);
    const c = f.componentInstance;
    c.filters = [
      { key: 'status', label: 'Trạng thái', type: 'chip-toggle', options: [{ label: 'Chờ AI', value: 'WAITING', count: 3 }] },
    ];
    f.detectChanges();
    c.toggleChip('status', 'WAITING');
    expect(c.isChipSelected('status', 'WAITING')).toBe(true);
    c.toggleChip('status', 'WAITING');
    expect(c.isChipSelected('status', 'WAITING')).toBe(false);
  });
});

describe('SummaryMetricCard extensions', () => {
  it('tone=danger và hint', () => {
    const f = TestBed.createComponent(SummaryMetricCardComponent);
    f.componentRef.setInput('label', 'MaxDD');
    f.componentInstance.value = '31%';
    f.componentInstance.tone = 'danger';
    f.componentInstance.hint = 'ngưỡng ≤ 20%';
    f.detectChanges();
    expect(f.nativeElement.querySelector('.summary-metric-card--danger')).not.toBeNull();
    expect(f.nativeElement.textContent).toContain('ngưỡng ≤ 20%');
  });
});

describe('BreakpointObserver stub guard', () => {
  it('SharedModule cung cấp BreakpointObserver', () => {
    expect(TestBed.inject(BreakpointObserver)).toBeTruthy();
  });
});
