import { ChangeDetectionStrategy, Component, computed, input } from '@angular/core';
import type { TimelineItem } from '@shared/ui/data-display/timeline/timeline.component';
import type { ExperimentNote } from '../../../models/experiment/experiment.model';

/** Ghi chú của AI theo dòng thời gian; mới nhất ở trên. */
@Component({
  selector: 'tb-experiment-notes',
  standalone: false,
  changeDetection: ChangeDetectionStrategy.OnPush,
  styles: `
    :host { display: block; min-width: 0; }
    .card { padding: 16px; border: 1px solid var(--app-border); border-radius: 12px; background: var(--app-surface); display: grid; gap: 10px; min-width: 0; }
    h3 { margin: 0; font-size: 1rem; }
  `,
  template: `
    <section class="card">
      <h3>{{ 'tradeBot.experiments.notes' | translateContent }}</h3>
      <app-data-timeline [items]="items()" emptyTitle="tradeBot.experiments.notesEmpty"></app-data-timeline>
    </section>
  `,
})
export class ExperimentNotesComponent {
  readonly notes = input.required<readonly ExperimentNote[]>();
  protected readonly items = computed<TimelineItem[]>(() =>
    [...this.notes()].sort((a, b) => b.at.localeCompare(a.at)).map((n, i) => ({ id: i, title: n.text, time: n.at, icon: 'pi pi-sparkles', variant: 'info' as const })),
  );
}
