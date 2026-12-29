import { ComponentFixture, TestBed } from '@angular/core/testing';
import { By } from '@angular/platform-browser';
import { describe, expect, it } from 'vitest';
import { DEMO_BLOCKS, DEMO_ROLES } from '../../../../api/demo/demo-catalog';
import type { NodePanelVm } from '../../flow-editor.vm';
import { WorkflowModule } from '../../../../workflow.module';
import { ModelPickerComponent } from '../model-picker/model-picker.component';
import { NodeRoutesComponent } from '../node-routes/node-routes.component';
import { NodePanelComponent } from './node-panel.component';

const vm: NodePanelVm = {
  node: { id: 'translate', kind: 'task', name: 'Dịch chương', block: 'translate', modelRole: 'translate', retry: null, maxRounds: null },
  block: DEMO_BLOCKS.find((block) => block.key === 'translate') ?? null,
  outputTags: DEMO_BLOCKS.find((block) => block.key === 'translate')?.gives ?? [],
  selectedEntry: { block: 'translate', kind: 'task', name: 'Dịch chương', description: 'AI dịch chương từ câu gốc.', group: 'Dịch' },
  missingBlock: false,
  choices: [],
  roles: DEMO_ROLES,
  fallbackRole: 'translate',
  routes: null,
};

describe('NodePanelComponent', () => {
  let fixture: ComponentFixture<NodePanelComponent>;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [WorkflowModule],
    }).compileComponents();
    fixture = TestBed.createComponent(NodePanelComponent);
  });

  it('shows block details and emits rename and retry changes', () => {
    fixture.componentRef.setInput('vm', vm);
    const names: string[] = [];
    const retries: number[] = [];
    fixture.componentInstance.rename.subscribe((value) => names.push(value));
    fixture.componentInstance.retryChange.subscribe((value) => retries.push(value));
    fixture.detectChanges();

    const text = (fixture.nativeElement as HTMLElement).textContent ?? '';
    expect(text).toContain('AI dịch chương từ câu gốc.');
    expect(text).toContain('Cần có');
    expect(text).toContain('Tạo ra');
    expect(text).not.toContain('workflow.');
    const retryButtons = Array.from((fixture.nativeElement as HTMLElement).querySelectorAll('app-button button'));
    expect(retryButtons.some((button) => button.textContent?.includes('Thử lại 1 lần rồi báo') && button.getAttribute('aria-pressed') === 'true')).toBe(true);
    fixture.componentInstance.onRename('Bản dịch');
    fixture.componentInstance.onRetryChange(3);

    expect(names).toEqual(['Bản dịch']);
    expect(retries).toEqual([3]);
  });

  it('shows output tags produced by each block outcome without duplicates', () => {
    const qa = DEMO_BLOCKS.find((block) => block.key === 'qa');
    if (!qa) throw new Error('Expected the QA demo block');
    const outcomeTags = qa.outcomes.flatMap((outcome) => outcome.gives);
    fixture.componentRef.setInput('vm', {
      ...vm,
      node: { ...vm.node, id: 'qa', name: 'Chấm bản dịch', block: 'qa' },
      block: qa,
      outputTags: outcomeTags,
      selectedEntry: { block: 'qa', kind: 'task', name: 'Chấm bản dịch', description: 'Một AI khác so bản dịch với câu gốc.', group: 'Dịch' },
      fallbackRole: 'review',
    } satisfies NodePanelVm);
    fixture.detectChanges();

    const text = (fixture.nativeElement as HTMLElement).textContent ?? '';
    expect(text).toContain('Bản dịch đã đạt');
    expect(text).toContain('Góp ý');
    expect(text.match(/Bản dịch đã đạt/g)).toHaveLength(1);
  });

  it.each(['wait', 'waitBoundary'] as const)('never offers to replace a %s element with a block', (kind) => {
    fixture.componentRef.setInput('vm', {
      ...vm,
      node: { ...vm.node, id: 'x', name: 'Chờ model', block: kind === 'wait' ? 'wait' : null, kind },
      block: null,
      selectedEntry: null,
      missingBlock: kind === 'wait',
      choices: [{ block: 'translate', kind: 'task', name: 'Dịch chương', description: '', group: 'Dịch' }],
    } satisfies NodePanelVm);
    fixture.detectChanges();

    const element = fixture.nativeElement as HTMLElement;
    expect(element.querySelector('app-button')).toBeNull();
    expect(element.textContent).toContain('Chờ model');
    expect(element.textContent).not.toContain('workflow.');
  });

  it('renders the empty state when no node is selected', () => {
    fixture.componentRef.setInput('vm', null);
    fixture.detectChanges();

    expect((fixture.nativeElement as HTMLElement).textContent).toContain('Chọn một khối để xem thông tin.');
  });

  it('shows block details without edit controls in read-only mode', () => {
    fixture.componentRef.setInput('vm', vm);
    fixture.componentRef.setInput('readOnly', true);
    fixture.detectChanges();

    const element = fixture.nativeElement as HTMLElement;
    expect(element.textContent).toContain('AI dịch chương từ câu gốc.');
    expect((element.querySelector('app-input-text input') as HTMLInputElement | null)?.disabled).toBe(true);
    expect(element.querySelector('app-button[variant="destructive-outline"]')).toBeNull();
    expect(Array.from(element.querySelectorAll('app-button button')).every((button) => (button as HTMLButtonElement).disabled)).toBe(true);
  });

  it('shows the start title and note with routes but no chooser or remove action', () => {
    fixture.componentRef.setInput('vm', {
      ...vm,
      node: { id: 'start', kind: 'start', name: 'Luồng dịch', block: null, modelRole: null, retry: null, maxRounds: null },
      block: null,
      outputTags: [],
      selectedEntry: null,
      missingBlock: false,
      routes: {
        kind: 'start',
        branched: false,
        rows: [{ edgeId: 'start-next', condition: null, targetId: 'translate', targets: [{ value: 'translate', label: 'Dịch chương' }] }],
        roundsGateId: null,
        roundsValue: null,
      },
    } satisfies NodePanelVm);
    fixture.detectChanges();

    const element = fixture.nativeElement as HTMLElement;
    expect(element.textContent).toContain('Bắt đầu');
    expect(element.textContent).toContain('Luồng chạy khi có việc mới được đưa vào.');
    expect(element.textContent).toContain('Bước tiếp theo');
    expect(element.textContent).not.toContain('Khối này làm việc gì?');
    expect(element.querySelector('app-input-text')).toBeNull();
    expect(element.textContent).not.toContain('Xoá khối');
    expect(element.textContent).not.toContain('workflow.');
    expect(element.querySelector('app-button[variant="destructive-outline"]')).toBeNull();
  });

  it('forwards model, block, route, rounds, and remove actions', () => {
    fixture.componentRef.setInput('vm', {
      ...vm,
      routes: {
        kind: 'task',
        branched: false,
        rows: [{ edgeId: 'next', condition: null, targetId: 'qa', targets: [{ value: 'qa', label: 'Chấm bản dịch' }] }],
        roundsGateId: 'rounds',
        roundsValue: 5,
      },
    } satisfies NodePanelVm);
    const models: string[] = [];
    const blocks: string[] = [];
    const targets: string[] = [];
    const rounds: number[] = [];
    const removed: string[] = [];
    fixture.componentInstance.modelChange.subscribe((value) => models.push(value));
    fixture.componentInstance.blockChosen.subscribe(({ block }) => blocks.push(block));
    fixture.componentInstance.target.subscribe(({ targetId }) => targets.push(targetId));
    fixture.componentInstance.rounds.subscribe(({ value }) => rounds.push(value));
    fixture.componentInstance.removed.subscribe((value) => removed.push(value));
    fixture.detectChanges();

    fixture.debugElement.query(By.directive(ModelPickerComponent)).componentInstance.choose('review');
    fixture.debugElement.query(By.directive(NodeRoutesComponent)).componentInstance.onTargetChange('next', 'qa');
    fixture.debugElement.query(By.directive(NodeRoutesComponent)).componentInstance.changeRounds('rounds', 1);
    fixture.componentInstance.remove();

    expect(models).toEqual(['review']);
    expect(targets).toEqual(['qa']);
    expect(rounds).toEqual([6]);
    expect(removed).toEqual(['translate']);
    expect((fixture.nativeElement as HTMLElement).textContent).not.toContain('workflow.');

    fixture.componentRef.setInput('vm', {
      ...vm,
      node: { ...vm.node, id: 'new-task', name: '', block: null },
      block: null,
      outputTags: [],
      selectedEntry: null,
      missingBlock: false,
      choices: [{ block: 'summary', kind: 'task', name: 'Tóm tắt chương', description: 'Tóm tắt.', group: 'Ghi nhớ' }],
    } satisfies NodePanelVm);
    fixture.detectChanges();
    fixture.debugElement.query(By.css('app-button button')).nativeElement.click();
    expect(blocks).toEqual(['summary']);
  });

  it('keeps a removed block visible and explains when no replacement exists', () => {
    fixture.componentRef.setInput('vm', {
      ...vm,
      node: { ...vm.node, block: 'removed-block' },
      block: null,
      outputTags: [],
      selectedEntry: null,
      missingBlock: false,
      choices: [],
    } satisfies NodePanelVm);
    fixture.detectChanges();

    expect((fixture.nativeElement as HTMLElement).textContent).toContain('removed-block');
    expect((fixture.nativeElement as HTMLElement).textContent).toContain('Khối đã bị gỡ khỏi danh sách.');
    expect((fixture.nativeElement as HTMLElement).textContent).toContain('Không có khối để chọn.');
  });
});
