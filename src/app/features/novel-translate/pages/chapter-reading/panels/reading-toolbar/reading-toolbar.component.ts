import { DOCUMENT } from '@angular/common';
import {
  ChangeDetectionStrategy,
  Component,
  ElementRef,
  computed,
  inject,
  input,
  output,
} from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { fromEvent } from 'rxjs';
import { I18nService } from '@core/i18n/i18n.service';
import type { ChapterReading } from '../../../../models/reading.model';
import { hasTranslation, issueCount, shortTitle } from '../../chapter-reading.vm';

@Component({
  selector: 'nt-reading-toolbar',
  standalone: false,
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './reading-toolbar.component.html',
  styleUrl: './reading-toolbar.component.css',
})
export class ReadingToolbarComponent {
  private readonly i18n = inject(I18nService);
  private readonly host = inject<ElementRef<HTMLElement>>(ElementRef);

  readonly reading = input.required<ChapterReading | null>();
  readonly offline = input(false);
  readonly canExecute = input(false);
  readonly canApprove = input(false);
  readonly acting = input(false);
  readonly showSource = input(false);

  readonly back = output<void>();
  readonly refresh = output<void>();
  readonly openChapter = output<string>();
  readonly sourceToggle = output<void>();
  readonly panelToggle = output<void>();
  readonly send = output<void>();
  readonly approve = output<void>();
  readonly resumeMemory = output<void>();

  /** Bản đã đạt mới có `memory`; còn bước chưa xong (kể cả chưa chạy) thì cho chạy lại. */
  protected readonly canRerunTerms = computed(() => {
    const reading = this.reading();
    if (!reading || !this.canExecute() || reading.running || reading.queued) return false;
    const steps = reading.memory ?? [];
    return (
      steps.some((step) => step.status !== 'DONE') &&
      !steps.some((step) => step.status === 'RUNNING')
    );
  });

  protected readonly view = computed(() => {
    const reading = this.reading();
    if (!reading) return null;
    return {
      title: shortTitle(reading.title),
      translated: hasTranslation(reading),
      issues: issueCount(reading),
    };
  });
  protected readonly unsent = computed(
    () => this.reading()?.notes.filter((note) => note.status === 'UNSENT').length ?? 0,
  );
  protected readonly sendLabel = computed(() => {
    const label = this.i18n.t('novelTranslate.reading.send');
    return this.unsent() ? `${label} (${this.unsent()})` : label;
  });
  constructor() {
    fromEvent(inject(DOCUMENT), 'click')
      .pipe(takeUntilDestroyed())
      .subscribe((event) => this.closeMenus(event.target as Node));
  }

  private closeMenus(clicked: Node): void {
    this.host.nativeElement.querySelectorAll('details[open]').forEach((menu) => {
      if (!menu.contains(clicked)) menu.removeAttribute('open');
    });
  }
}
