import { ChangeDetectionStrategy, Component, computed, inject } from '@angular/core';
import { toSignal } from '@angular/core/rxjs-interop';
import { ActivatedRoute } from '@angular/router';
import { map } from 'rxjs';
import { TRADE_BOT_ROUTES } from '../../trade-bot.constants';

/** Màn "Xem rule trên chart": bọc `tb-rule-preview-panel` cho một rule đã lưu. */
@Component({
  selector: 'tb-rule-preview-page',
  standalone: false,
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <app-page-shell title="tradeBot.preview.title" subtitle="tradeBot.preview.subtitle" layout="wide" [breadcrumb]="breadcrumb()">
      <tb-rule-preview-panel [ref]="code()" target="rule"></tb-rule-preview-panel>
    </app-page-shell>
  `,
})
export class RulePreviewPage {
  private readonly route = inject(ActivatedRoute);
  protected readonly code = toSignal(this.route.paramMap.pipe(map((p) => p.get('code'))), { initialValue: this.route.snapshot?.paramMap?.get('code') ?? null });
  protected readonly breadcrumb = computed<{ label: string; routerLink?: string }[]>(() => [
    { label: 'tradeBot.nav.rules', routerLink: TRADE_BOT_ROUTES.rules },
    { label: this.code() ?? '', routerLink: this.code() ? TRADE_BOT_ROUTES.rule(this.code() as string) : undefined },
  ]);
}
