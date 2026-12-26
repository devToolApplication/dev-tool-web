import { ChangeDetectionStrategy, Component, computed, input, output } from '@angular/core';
import { groupBlocks } from '../../flow-editor.vm';
import type { BlockGroupVm, PaletteEntryVm } from '../../flow-editor.vm';

@Component({
  selector: 'wf-block-palette',
  standalone: false,
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './block-palette.component.html',
  styleUrl: './block-palette.component.css',
})
export class BlockPaletteComponent {
  readonly groups = input<readonly BlockGroupVm[]>([]);
  readonly query = input('');
  readonly queryChange = output<string>();
  readonly pick = output<{ readonly block: string; readonly event: Event }>();
  readonly visibleGroups = computed(() => groupBlocks(this.groups().flatMap((group) => group.entries), this.query()));

  onQueryChange(value: string | null): void {
    this.queryChange.emit(value ?? '');
  }

  onPick(entry: PaletteEntryVm, event: Event): void {
    this.pick.emit({ block: entry.block, event });
  }
}
