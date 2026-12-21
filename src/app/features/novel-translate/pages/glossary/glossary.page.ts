import { ChangeDetectionStrategy, Component, computed, inject } from '@angular/core';
import { ActivatedRoute } from '@angular/router';
import { PermissionService } from '@core/auth/permission.service';
import type { TableConfig } from '@shared/ui/patterns/table/table-config.model';
import type { GlossaryEntryRow } from '../../models/glossary-entry.model';
import { GlossaryStore } from '../../stores/glossary.store';

@Component({
  selector: 'nt-glossary-page',
  standalone: false,
  changeDetection: ChangeDetectionStrategy.OnPush,
  providers: [GlossaryStore],
  templateUrl: './glossary.page.html',
})
export class GlossaryPage {
  private readonly route = inject(ActivatedRoute);
  protected readonly permissions = inject(PermissionService);
  protected readonly store = inject(GlossaryStore);

  protected readonly novelId = this.route.snapshot.paramMap.get('novelId') ?? '';
  protected readonly canApprove = computed(() => this.permissions.has('NOVEL_TRANSLATE_CONFIG_WRITE'));

  protected readonly config: TableConfig<GlossaryEntryRow> = {
    rowKey: (row) => row.id,
    columns: [
      { key: 'original', header: 'novelTranslate.glossary.col.original', type: 'text', value: (r) => r.original, mobilePriority: 1 },
      { key: 'translated', header: 'novelTranslate.glossary.col.translated', type: 'text', value: (r) => r.translated, mobilePriority: 2 },
      { key: 'status', header: 'novelTranslate.glossary.col.status', type: 'custom', customTemplateKey: 'status' },
      { key: 'actions', header: 'novelTranslate.glossary.col.actions', type: 'custom', customTemplateKey: 'actions' },
    ],
  };

  constructor() {
    this.store.load(this.novelId);
  }

  protected onApprove(row: GlossaryEntryRow): void {
    this.store.approve(this.novelId, row.id);
  }
}
