import { ChangeDetectionStrategy, Component, computed, input, output } from '@angular/core';
import { Progress, languagePair } from '../../../../models/novel-view';
import type { NovelRow } from '../../../../models/novel.model';

@Component({
  selector: 'nt-novel-hero',
  standalone: false,
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './novel-hero.component.html',
  styleUrl: './novel-hero.component.css',
})
export class NovelHeroComponent {
  readonly novel = input.required<NovelRow>();
  readonly genres = input<readonly string[]>([]);
  readonly progress = input<Progress | null>(null);
  readonly canExecute = input(false);
  readonly busy = input(false);
  readonly stopAllBusy = input(false);
  readonly translateNext = output<void>();
  readonly stopAll = output<void>();

  protected readonly stats = ['done', 'review', 'running', 'pending'] as const;
  protected readonly languages = computed(() =>
    languagePair(this.novel().sourceLanguage, this.novel().targetLanguage),
  );
}
