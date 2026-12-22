import { ChangeDetectionStrategy, Component, inject, signal } from '@angular/core';
import { ActivatedRoute, Router } from '@angular/router';
import type { AppTabItem } from '@shared/ui/primitives/tabs/tabs.component';
import { NOVEL_TRANSLATE_ROUTES } from '../../novel-translate.constants';

/** Context của một truyện: thuật ngữ, thông tin đã ghi nhớ, thể loại. */
@Component({
  selector: 'nt-context-page',
  standalone: false,
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './context.page.html',
  styleUrl: './context.page.css',
})
export class ContextPage {
  private readonly router = inject(Router);

  protected readonly novelId = inject(ActivatedRoute).snapshot.paramMap.get('novelId') ?? '';
  protected readonly tab = signal('terms');
  protected readonly tabs: AppTabItem[] = [
    { label: 'novelTranslate.context.tab.terms', value: 'terms' },
    { label: 'novelTranslate.context.tab.facts', value: 'facts' },
    { label: 'novelTranslate.context.tab.genres', value: 'genres' },
  ];

  protected back(): void {
    void this.router.navigate([NOVEL_TRANSLATE_ROUTES.novelDetail(this.novelId)]);
  }
}
