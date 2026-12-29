import { ChangeDetectionStrategy, Component, input, output } from '@angular/core';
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
  readonly pick = output<{ readonly block: string; readonly event: Event }>();
  readonly visibleGroups = this.groups;

  onPick(entry: PaletteEntryVm, event: Event): void {
    if (entry.disabled) {
      event.preventDefault();
      return;
    }
    this.pick.emit({ block: entry.block, event });
  }
}
