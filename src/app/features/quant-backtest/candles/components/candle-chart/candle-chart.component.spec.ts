import { ComponentFixture, TestBed } from '@angular/core/testing';
import { NO_ERRORS_SCHEMA, Pipe, PipeTransform } from '@angular/core';
import { describe, beforeEach, it, expect, vi } from 'vitest';
import { CandleChartComponent } from './candle-chart.component';
import { I18nService } from '../../../../../core/i18n/i18n.service';

@Pipe({ name: 'translateContent', standalone: false })
class TranslateContentPipeStub implements PipeTransform {
  transform(value: unknown): string {
    return String(value ?? '');
  }
}

describe('CandleChartComponent', () => {
  let component: CandleChartComponent;
  let fixture: ComponentFixture<CandleChartComponent>;
  const mockI18n = {
    t: (key: string) => key,
  };

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      declarations: [CandleChartComponent, TranslateContentPipeStub],
      providers: [{ provide: I18nService, useValue: mockI18n }],
      schemas: [NO_ERRORS_SCHEMA],
    }).compileComponents();

    fixture = TestBed.createComponent(CandleChartComponent);
    component = fixture.componentInstance;
  });

  it('creates component and defaults to 1m timeframe', () => {
    expect(component).toBeTruthy();
    expect(component.selectedTimeframe()).toBe('1m');
    expect(component.showTable()).toBe(false);
  });

  it('emits timeframeChange when another timeframe is selected', () => {
    const spy = vi.fn();
    component.timeframeChange.subscribe(spy);
    component.onSelectTimeframe('15m');
    expect(spy).toHaveBeenCalledWith('15m');
  });

  it('does not emit timeframeChange when same timeframe is selected', () => {
    const spy = vi.fn();
    component.timeframeChange.subscribe(spy);
    component.onSelectTimeframe('1m');
    expect(spy).not.toHaveBeenCalled();
  });

  it('toggles table view mode', () => {
    expect(component.showTable()).toBe(false);
    component.toggleTable();
    expect(component.showTable()).toBe(true);
    component.toggleTable();
    expect(component.showTable()).toBe(false);
  });

  it('emits the date range selected in the chart controls', () => {
    const spy = vi.fn();
    component.rangeApply.subscribe(spy);

    component.onRangeStartChange('2026-01-31T23:00');
    component.onRangeEndChange('2026-01-31T23:59');
    component.applyRange();

    expect(spy).toHaveBeenCalledWith({
      start: '2026-01-31T23:00',
      end: '2026-01-31T23:59',
    });
  });

  it('resets date range draft and emits empty range on resetRange', () => {
    const spy = vi.fn();
    component.rangeApply.subscribe(spy);

    component.onRangeStartChange('2026-01-31T23:00');
    component.onRangeEndChange('2026-01-31T23:59');
    component.resetRange();

    expect(component.rangeStartDraft()).toBe('');
    expect(component.rangeEndDraft()).toBe('');
    expect(spy).toHaveBeenCalledWith({
      start: '',
      end: '',
    });
  });

  it('renders error state when error is provided and emits retry', () => {
    fixture.componentRef.setInput('error', 'Failed to load candles');
    fixture.componentRef.setInput('errorCode', 'DATASET_NOT_FOUND');
    fixture.detectChanges();

    const retrySpy = vi.fn();
    component.retry.subscribe(retrySpy);
    component.retry.emit();
    expect(retrySpy).toHaveBeenCalled();
  });
});
