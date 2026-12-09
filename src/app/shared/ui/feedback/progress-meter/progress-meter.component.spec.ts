import { TestBed } from '@angular/core/testing';
import { describe, expect, it } from 'vitest';
import { TranslateContentPipe } from '../../../pipes/translate-content.pipe';
import { ProgressMeterComponent } from './progress-meter.component';

describe('ProgressMeterComponent', () => {
  function create(inputs: Record<string, unknown>) {
    TestBed.configureTestingModule({ declarations: [ProgressMeterComponent, TranslateContentPipe] });
    const f = TestBed.createComponent(ProgressMeterComponent);
    for (const [k, v] of Object.entries(inputs)) f.componentRef.setInput(k, v);
    f.detectChanges();
    return f.nativeElement as HTMLElement;
  }

  it('value 40/87 → aria-valuenow 40 và thanh 46%', () => {
    const el = create({ value: 40, max: 87 });
    const track = el.querySelector('[role=progressbar]');
    expect(track?.getAttribute('aria-valuenow')).toBe('40');
    expect(track?.getAttribute('aria-valuemax')).toBe('87');
    expect((el.querySelector('.meter__bar') as HTMLElement).style.width).toBe('46%');
  });

  it('max = 0 không chia cho 0', () => {
    const el = create({ value: 5, max: 0 });
    expect((el.querySelector('.meter__bar') as HTMLElement).style.width).toBe('0%');
  });

  it('indeterminate bỏ aria-valuenow', () => {
    const el = create({ indeterminate: true });
    expect(el.querySelector('[role=progressbar]')?.hasAttribute('aria-valuenow')).toBe(false);
  });
});
