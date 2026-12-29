import type { OnChanges, OnDestroy, SimpleChanges } from '@angular/core';
import { ChangeDetectionStrategy, Component, computed, inject, input, output, signal } from '@angular/core';
import { HttpErrorResponse } from '@angular/common/http';
import { Subscription } from 'rxjs';
import { I18nService } from '@core/i18n/i18n.service';
import { extractErrorCode, extractErrorMessage } from '@core/http/error-message';
import { ConfirmDialogService } from '@shared/ui/overlay/confirm-dialog/confirm-dialog.service';
import type { DataTagDto, PromptDto, PromptRevisionDto } from '../../models/workflow.dto';
import { WorkflowApi } from '../../api/workflow-api';

export interface PromptDrawerContext {
  readonly nodeId: string;
  readonly promptKey: string;
  readonly blockKey: string;
  readonly service: string;
  readonly blockName: string;
  readonly variables: readonly DataTagDto[];
  readonly sharedBy: readonly string[];
}

interface PromptVariableVm {
  readonly key: string;
  readonly label: string;
  readonly used: boolean;
}

@Component({
  selector: 'wf-prompt-drawer',
  standalone: false,
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './prompt-drawer.component.html',
  styleUrl: './prompt-drawer.component.css',
})
export class PromptDrawerComponent implements OnChanges, OnDestroy {
  readonly context = input<PromptDrawerContext | null>(null);
  readonly canEdit = input(false);
  readonly closed = output<void>();

  private readonly api = inject(WorkflowApi);
  private readonly confirm = inject(ConfirmDialogService);
  private readonly i18n = inject(I18nService);
  private requestId = 0;
  private promptRequest?: Subscription;
  private saveRequest?: Subscription;
  private previewRequest?: Subscription;

  readonly drawerOpen = signal(false);
  readonly prompt = signal<PromptDto | null>(null);
  readonly draft = signal('');
  readonly savedText = signal('');
  readonly baseVersion = signal(0);
  readonly loading = signal(false);
  readonly saving = signal(false);
  readonly previewLoading = signal(false);
  readonly previewText = signal<string | null>(null);
  readonly viewedRevision = signal<PromptRevisionDto | null>(null);
  readonly error = signal<string | null>(null);
  readonly conflict = signal(false);
  readonly dirty = computed(() => this.draft() !== this.savedText());
  readonly sharedWarning = computed(() => {
    const sharedBy = this.context()?.sharedBy ?? [];
    if (sharedBy.length < 2) return null;
    return this.i18n.t('workflow.prompt.sharedWarning').replace('{blocks}', sharedBy.join(', '));
  });
  readonly variables = computed<readonly PromptVariableVm[]>(() => {
    const used = new Set([...this.draft().matchAll(/\{\{([A-Za-z][A-Za-z0-9]*)\}\}/g)].map((match) => match[1]));
    const language = this.i18n.language();
    return (this.context()?.variables ?? []).map((variable) => ({
      key: variable.key,
      label: variable.label[language],
      used: used.has(variable.key),
    }));
  });

  ngOnChanges(changes: SimpleChanges): void {
    if (changes['context']) {
      const context = this.context();
      this.requestId += 1;
      this.promptRequest?.unsubscribe();
      this.saveRequest?.unsubscribe();
      this.previewRequest?.unsubscribe();
      this.promptRequest = undefined;
      this.saveRequest = undefined;
      this.previewRequest = undefined;
      this.prompt.set(null);
      this.draft.set('');
      this.savedText.set('');
      this.baseVersion.set(0);
      this.error.set(null);
      this.conflict.set(false);
      this.previewText.set(null);
      this.viewedRevision.set(null);
      this.drawerOpen.set(context !== null);
      if (context) this.loadPrompt(this.requestId);
    }
  }

  ngOnDestroy(): void {
    this.promptRequest?.unsubscribe();
    this.saveRequest?.unsubscribe();
    this.previewRequest?.unsubscribe();
  }

  onDraftChange(value: string | null): void {
    this.draft.set(value ?? '');
    this.error.set(null);
    this.conflict.set(false);
    this.previewText.set(null);
  }

  insertVariable(key: string): void {
    const textarea = document.body.querySelector<HTMLTextAreaElement>('[data-prompt-editor] textarea');
    const currentText = this.draft();
    const start = textarea?.selectionStart ?? currentText.length;
    const end = textarea?.selectionEnd ?? start;
    const token = `{{${key}}}`;
    const nextText = `${currentText.slice(0, start)}${token}${currentText.slice(end)}`;
    this.onDraftChange(nextText);
    if (textarea) {
      textarea.value = nextText;
      textarea.focus();
      textarea.setSelectionRange(start + token.length, start + token.length);
    }
  }

  viewRevision(revision: PromptRevisionDto): void {
    this.viewedRevision.set(revision);
    this.previewText.set(null);
  }

  restoreRevision(revision: PromptRevisionDto): void {
    if (!this.canEdit()) return;
    this.viewedRevision.set(null);
    this.onDraftChange(revision.text);
  }

  save(): void {
    const context = this.context();
    if (!context || !this.canEdit() || this.saving() || !this.dirty()) return;
    const requestId = this.requestId;
    const text = this.draft();
    this.saving.set(true);
    this.error.set(null);
    this.saveRequest?.unsubscribe();
    this.saveRequest = this.api.savePrompt(context.promptKey, { text, baseVersion: this.baseVersion() }).subscribe({
      next: (prompt) => {
        if (requestId !== this.requestId) return;
        this.prompt.set(prompt);
        this.baseVersion.set(prompt.version);
        this.savedText.set(text);
        this.saving.set(false);
        this.conflict.set(false);
      },
      error: (error: unknown) => {
        if (requestId !== this.requestId) return;
        this.saving.set(false);
        this.setSaveError(error);
      },
    });
  }

  preview(): void {
    const context = this.context();
    if (!context || !this.canEdit() || this.previewLoading()) return;
    const requestId = this.requestId;
    this.previewLoading.set(true);
    this.error.set(null);
    this.previewRequest?.unsubscribe();
    this.previewRequest = this.api.previewPrompt(context.blockKey, context.service, {
      [context.promptKey]: this.draft(),
    }).subscribe({
      next: (result) => {
        if (requestId !== this.requestId) return;
        this.previewLoading.set(false);
        this.viewedRevision.set(null);
        this.previewText.set(result.prompt);
      },
      error: () => {
        if (requestId !== this.requestId) return;
        this.previewLoading.set(false);
        this.error.set('workflow.prompt.previewError');
      },
    });
  }

  readonly allowClose = async (): Promise<boolean> => {
    if (this.dirty()) {
      return this.confirm.confirm({
        title: 'workflow.prompt.closeTitle',
        message: 'workflow.prompt.closeDirty',
        confirmText: 'workflow.prompt.closeConfirm',
        variant: 'warning',
      });
    }
    return true;
  };

  onClosed(): void {
    this.drawerOpen.set(false);
    this.closed.emit();
  }

  reload(): void {
    this.requestId += 1;
    this.saveRequest?.unsubscribe();
    this.previewRequest?.unsubscribe();
    this.loadPrompt(this.requestId);
  }

  private loadPrompt(requestId: number): void {
    const context = this.context();
    if (!context) return;
    this.loading.set(true);
    this.error.set(null);
    this.conflict.set(false);
    this.promptRequest?.unsubscribe();
    this.promptRequest = this.api.getPrompt(context.promptKey).subscribe({
      next: (prompt) => {
        if (requestId !== this.requestId) return;
        this.prompt.set(prompt);
        this.baseVersion.set(prompt.version);
        this.draft.set(prompt.text);
        this.savedText.set(prompt.text);
        this.viewedRevision.set(null);
        this.previewText.set(null);
        this.loading.set(false);
      },
      error: () => {
        if (requestId !== this.requestId) return;
        this.loading.set(false);
        this.error.set('workflow.prompt.loadError');
      },
    });
  }

  private setSaveError(error: unknown): void {
    const code = extractErrorCode(error);
    if (code === 'AI_AGENT_PROMPT_UNKNOWN_VARIABLE') {
      const message = extractErrorMessage(error) ?? '';
      const variable = /Unknown prompt variable:\s*([A-Za-z][A-Za-z0-9]*)/.exec(message)?.[1] ?? 'unknown';
      this.error.set(this.i18n.t('workflow.prompt.unknownVariable').replace('{name}', variable));
      return;
    }
    if (code === 'AI_AGENT_PROMPT_CONFLICT' ||
      ((error instanceof HttpErrorResponse || error instanceof Error) && 'status' in error && error.status === 409)) {
      this.conflict.set(true);
      this.error.set('workflow.prompt.conflict');
      return;
    }
    this.error.set(extractErrorMessage(error) ?? 'workflow.prompt.saveError');
  }
}
