import { TestBed } from '@angular/core/testing';
import { RouterModule } from '@angular/router';
import { describe, expect, it } from 'vitest';
import { TranslateContentPipe } from '../../../pipes/translate-content.pipe';
import { ChipComponent } from './chip.component';

function setup(inputs: Record<string, unknown>) {
  TestBed.configureTestingModule({
    imports: [RouterModule.forRoot([])],
    declarations: [ChipComponent, TranslateContentPipe],
  });
  const f = TestBed.createComponent(ChipComponent);
  f.componentRef.setInput('label', 'mfe');
  for (const [k, v] of Object.entries(inputs)) f.componentRef.setInput(k, v);
  const events = { clicks: 0, removes: 0 };
  f.componentInstance.chipClick.subscribe(() => events.clicks++);
  f.componentInstance.remove.subscribe(() => events.removes++);
  f.detectChanges();
  return { el: f.nativeElement as HTMLElement, events };
}

describe('ChipComponent', () => {
  it('có routerLink → render <a>', () => {
    const { el } = setup({ routerLink: '/trade-bot/setups' });
    expect(el.querySelector('a.chip__main')).not.toBeNull();
  });

  it('không tương tác → <span>', () => {
    const { el } = setup({});
    expect(el.querySelector('span.chip__main')).not.toBeNull();
    expect(el.querySelector('button')).toBeNull();
  });

  it('interactive → <button>; bấm phát chipClick', () => {
    const { el, events } = setup({ interactive: true });
    (el.querySelector('button.chip__main') as HTMLElement).click();
    expect(events.clicks).toBe(1);
  });

  it('removable: bấm × phát remove, không phát chipClick', () => {
    const { el, events } = setup({ interactive: true, removable: true });
    (el.querySelector('.chip__remove') as HTMLElement).click();
    expect(events.removes).toBe(1);
    expect(events.clicks).toBe(0);
  });

  it('disabled: aria-disabled và bấm không phát', () => {
    const { el, events } = setup({ interactive: true, removable: true, disabled: true });
    const main = el.querySelector('.chip__main') as HTMLElement;
    expect(main.getAttribute('aria-disabled')).toBe('true');
    main.click();
    (el.querySelector('.chip__remove') as HTMLElement).click();
    expect(events.clicks).toBe(0);
    expect(events.removes).toBe(0);
  });
});
