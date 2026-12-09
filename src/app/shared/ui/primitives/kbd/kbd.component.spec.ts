import { TestBed } from '@angular/core/testing';
import { describe, expect, it } from 'vitest';
import { KbdComponent } from './kbd.component';

describe('KbdComponent', () => {
  it('render mỗi phím một thẻ <kbd>', () => {
    TestBed.configureTestingModule({ declarations: [KbdComponent] });
    const f = TestBed.createComponent(KbdComponent);
    f.componentRef.setInput('keys', ['Ctrl', 'K']);
    f.detectChanges();
    const kbds = f.nativeElement.querySelectorAll('kbd');
    expect(kbds.length).toBe(2);
    expect(kbds[1].textContent).toBe('K');
  });
});
