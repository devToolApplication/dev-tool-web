import { ChangeDetectionStrategy, Component, input, output } from '@angular/core';

@Component({
  selector: 'wf-editor-toolbar',
  standalone: false,
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './editor-toolbar.component.html',
  styleUrl: './editor-toolbar.component.css',
})
export class EditorToolbarComponent {
  readonly hasDraft = input(false);
  readonly editable = input(false);
  readonly compactActions = input(false);
  readonly canSave = input(false);
  readonly canPublish = input(false);
  readonly isSaving = input(false);
  readonly isDemo = input(false);
  readonly xml = input('');
  readonly showXml = input(false);

  readonly undo = output<void>();
  readonly discard = output<void>();
  readonly save = output<void>();
  readonly xmlRequested = output<void>();
  readonly publish = output<void>();
  readonly showXmlChange = output<boolean>();
}
