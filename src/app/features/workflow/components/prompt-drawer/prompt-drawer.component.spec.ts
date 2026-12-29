import { ComponentFixture, TestBed } from '@angular/core/testing';
import { of, Subject, throwError } from 'rxjs';
import { ApiEnvelopeError } from '@core/http/error-message';
import { ConfirmDialogService } from '@shared/ui/overlay/confirm-dialog/confirm-dialog.service';
import { WorkflowApi } from '../../api/workflow-api';
import { WorkflowModule } from '../../workflow.module';
import type { PromptDto } from '../../models/workflow.dto';
import type { PromptDrawerContext } from './prompt-drawer.component';
import { PromptDrawerComponent } from './prompt-drawer.component';

const prompt: PromptDto = {
  key: 'translation.common',
  version: 3,
  text: 'Translate {{segments}}',
  updatedBy: 'editor',
  updatedAt: '2026-12-29T00:00:00Z',
  history: [{ version: 2, text: 'Old {{segments}}', updatedBy: 'editor', updatedAt: '2026-12-28T00:00:00Z' }],
};

const context: PromptDrawerContext = {
  nodeId: 'translate-node',
  promptKey: 'translation.common',
  blockKey: 'translate',
  service: 'novel-translate-service',
  blockName: 'Translate chapter',
  variables: [{ key: 'segments', label: { vi: 'Các đoạn', en: 'Segments' } }],
  sharedBy: ['Translate chapter', 'Revise translation'],
};

describe('PromptDrawerComponent', () => {
  let fixture: ComponentFixture<PromptDrawerComponent>;
  let api: {
    getPrompt: ReturnType<typeof vi.fn>;
    savePrompt: ReturnType<typeof vi.fn>;
    previewPrompt: ReturnType<typeof vi.fn>;
  };
  let confirm: { confirm: ReturnType<typeof vi.fn> };

  beforeEach(async () => {
    api = {
      getPrompt: vi.fn(() => of(prompt)),
      savePrompt: vi.fn(() => of(prompt)),
      previewPrompt: vi.fn(() => of({ prompt: 'Expanded prompt' })),
    };
    confirm = { confirm: vi.fn(() => Promise.resolve(false)) };
    await TestBed.configureTestingModule({
      imports: [WorkflowModule],
      providers: [
        { provide: WorkflowApi, useValue: api },
        { provide: ConfirmDialogService, useValue: confirm },
      ],
    }).compileComponents();
    fixture = TestBed.createComponent(PromptDrawerComponent);
    fixture.componentRef.setInput('context', context);
    fixture.componentRef.setInput('canEdit', true);
    fixture.detectChanges();
    await fixture.whenStable();
    fixture.detectChanges();
  });

  it('inserts a clicked variable at the textarea caret', () => {
    const textarea = document.body.querySelector<HTMLTextAreaElement>('.app-drawer__panel textarea');
    expect(textarea).not.toBeNull();
    if (!textarea) throw new Error('Prompt textarea missing');
    textarea.value = 'Translate  now';
    textarea.dispatchEvent(new Event('input', { bubbles: true }));
    textarea.setSelectionRange(10, 10);
    fixture.detectChanges();

    const variable = document.body.querySelector<HTMLButtonElement>('[data-variable="segments"] button');
    expect(variable).not.toBeNull();
    variable?.click();
    fixture.detectChanges();

    expect(textarea.value).toBe('Translate {{segments}} now');
  });

  it('keeps typed text when the server rejects an unknown variable', async () => {
    api.savePrompt.mockReturnValue(throwError(() => new ApiEnvelopeError(
      'AI_AGENT_PROMPT_UNKNOWN_VARIABLE', 'Unknown prompt variable: mystery', 400, null,
    )));
    const textarea = document.body.querySelector<HTMLTextAreaElement>('.app-drawer__panel textarea');
    if (!textarea) throw new Error('Prompt textarea missing');
    textarea.value = 'Draft {{mystery}}';
    textarea.dispatchEvent(new Event('input', { bubbles: true }));
    fixture.detectChanges();

    await fixture.componentInstance.save();
    fixture.detectChanges();

    expect(textarea.value).toBe('Draft {{mystery}}');
    expect(document.body.querySelector('.app-drawer__panel')?.textContent).toContain('mystery');
  });

  it('keeps typed text and offers reload after a version conflict', async () => {
    api.savePrompt.mockReturnValue(throwError(() => new ApiEnvelopeError(
      'AI_AGENT_PROMPT_CONFLICT', 'Workflow prompt was changed by another user', 409, null,
    )));
    const textarea = document.body.querySelector<HTMLTextAreaElement>('.app-drawer__panel textarea');
    if (!textarea) throw new Error('Prompt textarea missing');
    textarea.value = 'My unsaved edit';
    textarea.dispatchEvent(new Event('input', { bubbles: true }));
    fixture.detectChanges();

    await fixture.componentInstance.save();
    fixture.detectChanges();

    expect(textarea.value).toBe('My unsaved edit');
    expect(document.body.querySelector('.app-drawer__panel')?.textContent).toContain('Tải lại phiên bản mới');
  });

  it('warns when translation.common is shared by multiple blocks', () => {
    expect(document.body.querySelector('.app-drawer__panel')?.textContent).toContain('Translate chapter');
    expect(document.body.querySelector('.app-drawer__panel')?.textContent).toContain('Revise translation');
  });

  it('ignores a stale response after another prompt opens', async () => {
    const stale = new Subject<PromptDto>();
    api.getPrompt.mockReturnValueOnce(stale).mockReturnValueOnce(of({ ...prompt, key: 'latest', text: 'Latest draft' }));

    fixture.componentRef.setInput('context', { ...context, promptKey: 'stale' });
    fixture.detectChanges();
    fixture.componentRef.setInput('context', { ...context, promptKey: 'latest' });
    fixture.detectChanges();
    await fixture.whenStable();
    stale.next({ ...prompt, key: 'stale', text: 'Stale draft' });
    fixture.detectChanges();

    expect(fixture.componentInstance.prompt()?.key).toBe('latest');
    expect(fixture.componentInstance.draft()).toBe('Latest draft');
  });

  it('asks for confirmation before closing a dirty prompt', async () => {
    const textarea = document.body.querySelector<HTMLTextAreaElement>('.app-drawer__panel textarea');
    if (!textarea) throw new Error('Prompt textarea missing');
    textarea.value = 'Changed draft';
    textarea.dispatchEvent(new Event('input', { bubbles: true }));
    fixture.detectChanges();

    document.body.querySelector<HTMLButtonElement>('.app-drawer__header app-button button')?.click();
    await fixture.whenStable();

    expect(confirm.confirm).toHaveBeenCalledOnce();
    expect(fixture.componentInstance.drawerOpen()).toBe(true);
  });
});
