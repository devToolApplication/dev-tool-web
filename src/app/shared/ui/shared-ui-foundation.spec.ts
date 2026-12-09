import { Type } from '@angular/core';
import { TestBed } from '@angular/core/testing';

import { SharedModule } from '@shared/shared.module';
import { AvatarComponent } from '@shared/ui/primitives/avatar/avatar';
import { DialogComponent } from '@shared/ui/primitives/dialog/dialog';
import { FluidComponent } from '@shared/ui/primitives/fluid/fluid';
import { IconFieldComponent } from '@shared/ui/primitives/icon-field/icon-field';
import { MessageComponent } from '@shared/ui/primitives/message/message';
import { PanelMenuComponent } from '@shared/ui/primitives/panel-menu/panel-menu';
import { RippleComponent } from '@shared/ui/primitives/ripple/ripple';
import { TieredMenuComponent } from '@shared/ui/primitives/tiered-menu/tiered-menu';
import { ToastComponent } from '@shared/ui/primitives/toast/toast';
import { ToolbarComponent } from '@shared/ui/primitives/toolbar/toolbar';
import { TooltipComponent } from '@shared/ui/primitives/tooltip/tooltip';
import { provideSharedTesting } from '@shared/testing/shared-test.providers';
import { BadgeComponent } from './data-display/badge/badge.component';
import { CopyableTextComponent } from './data-display/copyable-text/copyable-text.component';
import { DiffViewerComponent } from './data-display/diff-viewer/diff-viewer.component';
import { JsonViewerComponent } from './data-display/json-viewer/json-viewer.component';
import { KeyValueListComponent } from './data-display/key-value-list/key-value-list.component';
import { TimelineComponent as DataTimelineComponent } from './data-display/timeline/timeline.component';
import { AlertComponent } from './feedback/alert/alert.component';
import { EmptyStateComponent } from './feedback/empty-state/empty-state.component';
import { ErrorStateComponent } from './feedback/error-state/error-state.component';
import { LoadingSkeletonComponent } from './feedback/loading-skeleton/loading-skeleton.component';
import { ActionToolbarComponent } from './layout/action-toolbar/action-toolbar.component';
import { FilterPanelComponent } from './layout/filter-panel/filter-panel.component';
import { PageHeaderComponent } from './layout/page-header/page-header.component';
import { PageShellComponent } from './layout/page-shell/page-shell.component';
import { SectionPanelComponent } from './layout/section-panel/section-panel.component';
import { ConfirmDialogHostComponent } from './overlay/confirm-dialog/confirm-dialog-host.component';
import { DrawerComponent } from './overlay/drawer/drawer.component';

describe('Shared UI foundation', () => {
  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [SharedModule],
      providers: provideSharedTesting(),
    }).compileComponents();
  });

  it('should create generic feedback, overlay, layout and data-display components', () => {
    const components: Array<Type<unknown>> = [
      EmptyStateComponent,
      ErrorStateComponent,
      LoadingSkeletonComponent,
      AlertComponent,
      ConfirmDialogHostComponent,
      DrawerComponent,
      PageHeaderComponent,
      PageShellComponent,
      SectionPanelComponent,
      FilterPanelComponent,
      ActionToolbarComponent,
      BadgeComponent,
      CopyableTextComponent,
      JsonViewerComponent,
      KeyValueListComponent,
      DiffViewerComponent,
      DataTimelineComponent,
      AvatarComponent,
      DialogComponent,
      MessageComponent,
      TieredMenuComponent,
      ToastComponent,
      ToolbarComponent,
      PanelMenuComponent,
      FluidComponent,
      IconFieldComponent,
      RippleComponent,
      TooltipComponent,
    ];

    components.forEach((componentType) => {
      const fixture = TestBed.createComponent(componentType);
      fixture.detectChanges();
      expect(fixture.componentInstance).toBeTruthy();
      fixture.destroy();
    });
  });
});
