import { CommonModule } from '@angular/common';
import { TestBed } from '@angular/core/testing';
import { describe, expect, it } from 'vitest';
import { TranslateContentPipe } from '@shared/pipes/translate-content.pipe';
import { TooltipComponent } from './tooltip';

describe('TooltipComponent', () => {
  it('opens on focus of its content and wraps long text when multiline', () => {
    TestBed.configureTestingModule({ imports: [CommonModule], declarations: [TooltipComponent, TranslateContentPipe] });
    const fixture = TestBed.createComponent(TooltipComponent);
    fixture.componentRef.setInput('text', 'một lý do dài');
    fixture.componentRef.setInput('multiline', true);
    fixture.detectChanges();
    const host = fixture.nativeElement as HTMLElement;

    host.querySelector('span')!.dispatchEvent(new FocusEvent('focusin'));
    fixture.detectChanges();
    const bubble = host.querySelector('div')!;
    expect(bubble.textContent).toContain('một lý do dài');
    expect(bubble.className).not.toContain('whitespace-nowrap');
    expect(bubble.className).toContain('whitespace-pre-line');
  });
});
