import { ComponentFixture, TestBed } from '@angular/core/testing';
import { By } from '@angular/platform-browser';
import { describe, expect, it } from 'vitest';
import type { NodeRoutesVm } from '../../flow-editor.vm';
import { WorkflowModule } from '../../../../workflow.module';
import { NodeRoutesComponent } from './node-routes.component';

describe('NodeRoutesComponent', () => {
  let fixture: ComponentFixture<NodeRoutesComponent>;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [WorkflowModule],
    }).compileComponents();
    fixture = TestBed.createComponent(NodeRoutesComponent);
  });

  it('emits a selected target and bounded rounds changes', () => {
    const vm: NodeRoutesVm = {
      kind: 'task',
      branched: false,
      rows: [{ edgeId: 'next', condition: null, targetId: 'qa', targets: [{ value: 'qa', label: 'Chấm bản dịch' }, { value: 'summary', label: 'Tóm tắt chương' }] }],
      roundsGateId: 'rounds',
      roundsValue: 1,
    };
    fixture.componentRef.setInput('vm', vm);
    const targets: Array<{ edgeId: string; targetId: string }> = [];
    const rounds: Array<{ gateId: string; value: number }> = [];
    fixture.componentInstance.target.subscribe((value) => targets.push(value));
    fixture.componentInstance.rounds.subscribe((value) => rounds.push(value));
    fixture.detectChanges();

    const select = fixture.debugElement.query(By.css('app-select')).componentInstance as { selectOption(value: string): void };
    select.selectOption('summary');
    fixture.componentInstance.changeRounds('rounds', -1);
    fixture.componentInstance.changeRounds('rounds', 1);

    const element = fixture.nativeElement as HTMLElement;
    expect(element.textContent).toContain('Chạy xong thì chuyển sang');
    expect(element.querySelectorAll('app-select')).toHaveLength(1);
    expect(element.textContent).not.toContain('Khối đích');
    expect(element.textContent).not.toContain('workflow.');
    expect(targets).toEqual([{ edgeId: 'next', targetId: 'summary' }]);
    expect(rounds).toEqual([{ gateId: 'rounds', value: 2 }]);
  });

  it('renders an empty routes state', () => {
    fixture.componentRef.setInput('vm', null);
    fixture.detectChanges();
    expect((fixture.nativeElement as HTMLElement).textContent).toContain('Chưa có đường đi để chỉnh.');
  });

  it('shows the unconnected hint and gateway heading', () => {
    fixture.componentRef.setInput('vm', {
      kind: 'task',
      branched: false,
      rows: [],
      roundsGateId: null,
      roundsValue: null,
    } satisfies NodeRoutesVm);
    fixture.detectChanges();

    const element = fixture.nativeElement as HTMLElement;
    expect(element.textContent).toContain('Bước tiếp theo');
    expect(element.textContent).toContain('Chưa nối. Bấm biểu tượng mũi tên cạnh khối rồi bấm vào khối đích.');

    fixture.componentRef.setInput('vm', {
      kind: 'gateway',
      branched: true,
      rows: [{ edgeId: 'branch', condition: 'Đạt', targetId: 'done', targets: [{ value: 'done', label: 'Xong' }] }],
      roundsGateId: 'rounds',
      roundsValue: 5,
    } satisfies NodeRoutesVm);
    fixture.detectChanges();
    expect(element.textContent).toContain('Các đường đi');
    expect(element.textContent).toContain('Nếu “Đạt” → chuyển sang');
    expect(element.textContent).toContain('Cho sửa tối đa mấy lượt?');
    expect(element.textContent).not.toContain('workflow.');
  });

  it('does not emit rounds outside the one-to-ten range', () => {
    fixture.componentRef.setInput('vm', {
      kind: 'gateway',
      branched: true,
      rows: [],
      roundsGateId: 'rounds',
      roundsValue: 10,
    } satisfies NodeRoutesVm);
    const rounds: Array<{ gateId: string; value: number }> = [];
    fixture.componentInstance.rounds.subscribe((value) => rounds.push(value));
    fixture.detectChanges();

    fixture.componentInstance.changeRounds('rounds', 1);
    expect(rounds).toEqual([]);
    expect((fixture.nativeElement as HTMLElement).textContent).toContain('10');
  });

  it('disables route and rounds controls in read-only mode', () => {
    fixture.componentRef.setInput('readOnly', true);
    fixture.componentRef.setInput('vm', {
      kind: 'gateway',
      branched: true,
      rows: [{ edgeId: 'branch', condition: 'Đạt', targetId: 'done', targets: [{ value: 'done', label: 'Xong' }] }],
      roundsGateId: 'rounds',
      roundsValue: 5,
    } satisfies NodeRoutesVm);
    fixture.detectChanges();

    expect(fixture.debugElement.query(By.css('app-select')).componentInstance.disabled).toBe(true);
    expect(Array.from((fixture.nativeElement as HTMLElement).querySelectorAll('app-button button'))
      .every((button) => (button as HTMLButtonElement).disabled)).toBe(true);
  });
});
