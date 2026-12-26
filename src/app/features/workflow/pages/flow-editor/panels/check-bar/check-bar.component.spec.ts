import { ComponentFixture, TestBed } from '@angular/core/testing';
import { By } from '@angular/platform-browser';
import { describe, expect, it } from 'vitest';
import type { ProblemLineVm } from '../../flow-editor.vm';
import { WorkflowModule } from '../../../../workflow.module';
import { CheckBarComponent } from './check-bar.component';

describe('CheckBarComponent', () => {
  let fixture: ComponentFixture<CheckBarComponent>;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [WorkflowModule],
    }).compileComponents();
    fixture = TestBed.createComponent(CheckBarComponent);
  });

  it('shows an accessible success state when there are no problems', () => {
    fixture.componentRef.setInput('lines', []);
    fixture.detectChanges();
    const text = (fixture.nativeElement as HTMLElement).textContent ?? '';
    const alerts = fixture.nativeElement.querySelectorAll('app-alert');
    expect(alerts).toHaveLength(1);
    expect(alerts[0]?.textContent?.trim()).toBe('✓ Sơ đồ chạy được');
    expect(fixture.debugElement.query(By.css('app-alert')).componentInstance.title).toBeUndefined();
    expect(text).not.toContain('workflow.');
  });

  it('renders problem details and emits focus for a problem element', () => {
    const lines: readonly ProblemLineVm[] = [{
      key: 'workflow.check.problem.unknownBlock',
      params: { name: 'Tóm tắt chương', item: 'Tóm tắt chương' },
      elementId: 'summary',
    }];
    fixture.componentRef.setInput('lines', lines);
    const focused: string[] = [];
    fixture.componentInstance.focus.subscribe((elementId) => focused.push(elementId));
    fixture.detectChanges();

    expect((fixture.nativeElement as HTMLElement).textContent).toContain('Tóm tắt chương');
    expect((fixture.nativeElement as HTMLElement).textContent).not.toContain('workflow.');
    (fixture.nativeElement as HTMLElement).querySelector('app-button button')?.dispatchEvent(new MouseEvent('click', { bubbles: true }));
    expect(focused).toEqual(['summary']);
  });

  it('renders server-provided error messages as plain text and keeps them focusable', () => {
    fixture.componentRef.setInput('lines', [{
      key: '',
      params: { name: '', item: '' },
      elementId: 'done',
      message: 'Backend requires one more output.',
    }]);
    const focused: string[] = [];
    fixture.componentInstance.focus.subscribe((elementId) => focused.push(elementId));
    fixture.detectChanges();

    expect((fixture.nativeElement as HTMLElement).textContent).toContain('Backend requires one more output.');
    expect((fixture.nativeElement as HTMLElement).textContent).not.toContain('Sơ đồ chạy được');
    (fixture.nativeElement as HTMLElement).querySelector('app-button button')?.dispatchEvent(new MouseEvent('click', { bubbles: true }));
    expect(focused).toEqual(['done']);
  });

  it('keeps problem actions compact, wrapped, and at least 44px high', () => {
    fixture.componentRef.setInput('lines', [
      { key: 'first', params: { name: '', item: '' }, elementId: 'first', message: 'First problem.' },
      { key: 'second', params: { name: '', item: '' }, elementId: 'second', message: 'Second problem.' },
    ]);
    fixture.detectChanges();

    const alert = fixture.debugElement.query(By.css('app-alert')).componentInstance as { message: string; title: string | undefined };
    const lines = (fixture.nativeElement as HTMLElement).querySelector('.check-bar__lines');
    const buttons = fixture.debugElement.queryAll(By.css('app-button'));
    expect(fixture.debugElement.queryAll(By.css('app-alert'))).toHaveLength(1);
    expect(alert.message).toBe('workflow.check.invalidTitle');
    expect(alert.title).toBeUndefined();
    expect(lines).not.toBeNull();
    expect(getComputedStyle(lines as HTMLElement).display).toBe('flex');
    expect(getComputedStyle(lines as HTMLElement).flexWrap).toBe('wrap');
    expect(buttons).toHaveLength(2);
    for (const button of buttons) {
      expect(button.componentInstance.block).toBe(false);
      expect(button.componentInstance.styleClass).toContain('min-h-11');
    }
  });
});
