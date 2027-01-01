import { ComponentFixture, TestBed } from '@angular/core/testing';
import { describe, expect, it } from 'vitest';
import { BarChartComponent } from './bar-chart.component';

describe('BarChartComponent', () => {
  let fixture: ComponentFixture<BarChartComponent>;

  beforeEach(() => {
    TestBed.configureTestingModule({ declarations: [BarChartComponent] });
    fixture = TestBed.createComponent(BarChartComponent);
    fixture.componentRef.setInput('ariaLabel', 'Token usage by day');
    fixture.componentRef.setInput('series', [
      { key: 'newInput', labelKey: 'New input', color: '--app-chart-new' },
      { key: 'cachedInput', labelKey: 'Cached input', color: '--app-chart-cache' },
      { key: 'output', labelKey: 'Output', color: '--app-chart-output' },
    ]);
    fixture.componentRef.setInput('bars', [
      { label: '2027-01-01', values: { newInput: 70, cachedInput: 30, output: 20 }, valueText: '120 tokens' },
      { label: '2027-01-02', values: { newInput: 60, cachedInput: 0, output: 0 }, valueText: '60 tokens' },
      { label: '2027-01-03', values: { newInput: 0, cachedInput: 0, output: 0 }, valueText: '0 tokens' },
    ]);
    fixture.detectChanges();
  });

  it('renders one proportional stacked column per datum and handles all-zero values', () => {
    const bars = fixture.nativeElement.querySelectorAll('[tabindex="0"]') as NodeListOf<HTMLElement>;

    expect(bars).toHaveLength(3);
    expect(Array.from(bars, (bar) => bar.style.height)).toEqual(['100%', '50%', '0%']);
  });

  it('makes every column keyboard-focusable and names each series value accessibly', () => {
    const bars = fixture.nativeElement.querySelectorAll('[tabindex="0"]') as NodeListOf<HTMLElement>;

    expect(Array.from(bars, (bar) => bar.getAttribute('aria-label'))).toEqual([
      expect.stringContaining('2027-01-01'),
      expect.stringContaining('2027-01-02'),
      expect.stringContaining('2027-01-03'),
    ]);
    expect(bars[0].getAttribute('aria-label')).toContain('New input: 70');
    expect(bars[0].getAttribute('aria-label')).toContain('Cached input: 30');
    expect(bars[0].getAttribute('aria-label')).toContain('Output: 20');
  });

  it('shows a text legend for every series', () => {
    expect(fixture.nativeElement.textContent).toContain('New input');
    expect(fixture.nativeElement.textContent).toContain('Cached input');
    expect(fixture.nativeElement.textContent).toContain('Output');
  });
});
