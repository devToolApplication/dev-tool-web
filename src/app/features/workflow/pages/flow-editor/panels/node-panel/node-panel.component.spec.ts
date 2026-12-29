import { ComponentFixture, TestBed } from '@angular/core/testing';
import { By } from '@angular/platform-browser';
import { describe, expect, it } from 'vitest';
import { DEMO_BLOCKS, DEMO_ROLES } from '../../../../api/demo/demo-catalog';
import type { NodePanelVm } from '../../flow-editor.vm';
import { WorkflowModule } from '../../../../workflow.module';
import { ModelPickerComponent } from '../model-picker/model-picker.component';
import { NodePanelComponent } from './node-panel.component';

const translateBlock = DEMO_BLOCKS.find((block) => block.key === 'translate');

if (!translateBlock) throw new Error('Expected the translation demo block');

const translateEntry = {
  block: 'translate',
  kind: 'task' as const,
  name: 'Dịch chương',
  description: translateBlock.description.vi,
  group: 'Dùng AI',
  icon: 'pi pi-language',
  disabled: false,
};

const taskVm: NodePanelVm = {
  node: {
    id: 'translate',
    kind: 'task',
    name: 'Dịch chương',
    block: 'translate',
    modelRole: 'translate',
    retry: null,
    maxRounds: null,
    retryDelays: '1,5,15',
  },
  block: translateBlock,
  outputTags: translateBlock.gives,
  selectedEntry: translateEntry,
  missingBlock: false,
  choices: [],
  roles: DEMO_ROLES,
  fallbackRole: 'translate',
  waitNodeId: 'wait',
  maxWaitMinutes: 11520,
  routes: null,
};

describe('NodePanelComponent', () => {
  let fixture: ComponentFixture<NodePanelComponent>;

  beforeEach(async () => {
    await TestBed.configureTestingModule({ imports: [WorkflowModule] }).compileComponents();
    fixture = TestBed.createComponent(NodePanelComponent);
  });

  it('uses shared selects for model, retry delays, and wait duration', () => {
    fixture.componentRef.setInput('vm', taskVm);
    fixture.detectChanges();

    const element = fixture.nativeElement as HTMLElement;
    expect(element.querySelectorAll('app-select')).toHaveLength(3);
    expect(element.textContent).toContain('Chờ model tối đa');
    expect(element.textContent).toContain('Lỗi khác hết quota: thử lại sau');
    expect(element.querySelector('app-input-text')).toBeNull();
  });

  it('emits model, validated retry-delay, and max-wait changes', () => {
    fixture.componentRef.setInput('vm', taskVm);
    const models: string[] = [];
    const retryDelays: Array<{ nodeId: string; value: string }> = [];
    const maxWait: Array<{ nodeId: string; value: number }> = [];
    fixture.componentInstance.modelChange.subscribe((value) => models.push(value));
    fixture.componentInstance.retryDelaysChange.subscribe((value) => retryDelays.push(value));
    fixture.componentInstance.maxWaitChange.subscribe((value) => maxWait.push(value));
    fixture.detectChanges();

    fixture.debugElement.query(By.directive(ModelPickerComponent)).componentInstance.onSelect('review');
    fixture.componentInstance.onRetryDelaysChange('1,5,30');
    fixture.componentInstance.onRetryDelaysChange('1,,30');
    fixture.componentInstance.onMaxWaitChange(4320);
    fixture.componentInstance.onMaxWaitChange(0);

    expect(models).toEqual(['review']);
    expect(retryDelays).toEqual([{ nodeId: 'translate', value: '1,5,30' }]);
    expect(maxWait).toEqual([{ nodeId: 'wait', value: 4320 }]);
  });

  it('disables every select and hides removal in read-only mode', () => {
    fixture.componentRef.setInput('vm', taskVm);
    fixture.componentRef.setInput('readOnly', true);
    fixture.detectChanges();

    const element = fixture.nativeElement as HTMLElement;
    expect(Array.from(element.querySelectorAll('app-select button')).every((button) =>
      (button as HTMLButtonElement).disabled,
    )).toBe(true);
    expect(element.querySelector('app-button[variant="destructive-outline"]')).toBeNull();
    const retryDelays: Array<{ nodeId: string; value: string }> = [];
    const maxWait: Array<{ nodeId: string; value: number }> = [];
    fixture.componentInstance.retryDelaysChange.subscribe((value) => retryDelays.push(value));
    fixture.componentInstance.maxWaitChange.subscribe((value) => maxWait.push(value));
    fixture.componentInstance.onRetryDelaysChange('1,5,30');
    fixture.componentInstance.onMaxWaitChange(4320);
    expect(retryDelays).toEqual([]);
    expect(maxWait).toEqual([]);
  });

  it.each(['wait', 'waitBoundary'] as const)('never offers replacement or removal for %s', (kind) => {
    const waitNode: NodePanelVm = {
      ...taskVm,
      node: {
        ...taskVm.node,
        id: kind,
        kind,
        block: kind === 'wait' ? 'wait' : null,
        name: 'Chờ model',
      },
      block: null,
      selectedEntry: null,
      missingBlock: kind === 'wait',
      choices: [translateEntry],
      waitNodeId: kind === 'wait' ? kind : null,
    };
    fixture.componentRef.setInput('vm', waitNode);
    const chosen: string[] = [];
    const removed: string[] = [];
    fixture.componentInstance.blockChosen.subscribe(({ block }) => chosen.push(block));
    fixture.componentInstance.removed.subscribe((id) => removed.push(id));
    fixture.detectChanges();

    fixture.componentInstance.chooseBlock(translateEntry);
    fixture.componentInstance.remove();

    const element = fixture.nativeElement as HTMLElement;
    expect(element.querySelector('app-button')).toBeNull();
    expect(chosen).toEqual([]);
    expect(removed).toEqual([]);
    expect(element.textContent).toContain('Chờ model');
  });
});
