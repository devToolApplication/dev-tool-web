import { TestBed } from '@angular/core/testing';
import { SharedModule } from '@shared/shared.module';
import { provideSharedTesting } from '@shared/testing/shared-test.providers';
import { beforeEach, describe, expect, it } from 'vitest';
import { CommandPaletteComponent } from './command-palette.component';
import type { CommandItem } from './command-palette.models';

const items: CommandItem[] = [
  { id: 'd', label: 'Thảo luận', group: 'Màn hình', route: '/trade-bot/discussions' },
  { id: 's', label: 'Setup', group: 'Màn hình', route: '/trade-bot/setups' },
  { id: 'c', label: 'BRK_V3', group: 'Setup', hint: 'đang chạy', route: '/trade-bot/setups/BRK_V3' },
];

function setup() {
  TestBed.configureTestingModule({ imports: [SharedModule], providers: provideSharedTesting() });
  const f = TestBed.createComponent(CommandPaletteComponent);
  f.componentRef.setInput('open', true);
  f.componentRef.setInput('items', items);
  const events = { queries: [] as string[], picks: [] as CommandItem[], closed: 0 };
  f.componentInstance.query.subscribe((q) => events.queries.push(q));
  f.componentInstance.pick.subscribe((i) => events.picks.push(i));
  f.componentInstance.closed.subscribe(() => events.closed++);
  f.detectChanges();
  return { f, events, el: f.nativeElement as HTMLElement };
}

describe('CommandPaletteComponent', () => {
  beforeEach(() => TestBed.resetTestingModule());

  it('gõ "thảo" → phát query("thảo")', () => {
    const { f, events, el } = setup();
    const input = el.querySelector('input') as HTMLInputElement;
    input.value = 'thảo';
    input.dispatchEvent(new Event('input'));
    f.detectChanges();
    expect(events.queries).toEqual(['thảo']);
  });

  it('↓ rồi Enter → pick mục thứ hai', () => {
    const { f, events, el } = setup();
    const dialog = el.querySelector('[role=dialog]') as HTMLElement;
    dialog.dispatchEvent(new KeyboardEvent('keydown', { key: 'ArrowDown', bubbles: true }));
    f.detectChanges();
    dialog.dispatchEvent(new KeyboardEvent('keydown', { key: 'Enter', bubbles: true }));
    expect(events.picks.map((i) => i.id)).toEqual(['s']);
  });

  it('Esc → closed', () => {
    const { el, events } = setup();
    (el.querySelector('[role=dialog]') as HTMLElement).dispatchEvent(
      new KeyboardEvent('keydown', { key: 'Escape', bubbles: true }),
    );
    expect(events.closed).toBe(1);
  });

  it('nhóm theo group và đánh dấu mục đang chọn bằng aria-activedescendant', () => {
    const { el } = setup();
    expect(el.querySelectorAll('[role=group]').length).toBe(2);
    expect(el.querySelectorAll('[role=option]').length).toBe(3);
    const input = el.querySelector('input') as HTMLInputElement;
    const active = el.querySelector('[aria-selected=true]') as HTMLElement;
    expect(input.getAttribute('aria-activedescendant')).toBe(active.id);
  });

  it('không có kết quả → thông báo trống', () => {
    const { f, el } = setup();
    f.componentRef.setInput('items', []);
    f.detectChanges();
    expect(el.querySelector('[role=status]')).not.toBeNull();
  });
});
