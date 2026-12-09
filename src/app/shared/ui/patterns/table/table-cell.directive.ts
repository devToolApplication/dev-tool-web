import { Directive, TemplateRef, inject, input } from '@angular/core';

/** `<ng-template appTableCell="latestRun" let-row>…</ng-template>` */
@Directive({ selector: 'ng-template[appTableCell]', standalone: false })
export class TableCellDirective {
  readonly key = input.required<string>({ alias: 'appTableCell' });
  readonly template = inject<TemplateRef<{ $implicit: unknown }>>(TemplateRef);
}
