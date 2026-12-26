import { TestBed } from '@angular/core/testing';
import { Router, provideRouter } from '@angular/router';
import { of } from 'rxjs';
import { describe, expect, it, vi } from 'vitest';
import { WorkflowApi } from '../../api/workflow-api';
import type { FlowSummaryDto } from '../../models/workflow.dto';
import { WorkflowModule } from '../../workflow.module';
import { FlowListPage } from './flow-list.page';

const flows: readonly FlowSummaryDto[] = [
  {
    key: 'translation.chapter',
    name: 'Dịch một chương',
    publishedVersion: 1,
    hasDraft: true,
    updatedAt: null,
  },
];

function setup() {
  TestBed.resetTestingModule();
  TestBed.configureTestingModule({
    imports: [WorkflowModule],
    providers: [
      provideRouter([]),
      { provide: WorkflowApi, useValue: { isDemo: true, listFlows: vi.fn().mockReturnValue(of(flows)) } },
    ],
  });
  const navigate = vi.spyOn(TestBed.inject(Router), 'navigate').mockResolvedValue(true);
  const fixture = TestBed.createComponent(FlowListPage);
  fixture.detectChanges();
  return { fixture, navigate, element: fixture.nativeElement as HTMLElement };
}

describe('FlowListPage', () => {
  it('shows the demo alert and the flow list', () => {
    const { element } = setup();

    expect(element.querySelector('app-alert')?.textContent).toContain('Bản thử, chưa chạy thật');
    expect(element.textContent).toContain('Dịch một chương');
    expect(element.querySelector('app-badge')).not.toBeNull();
  });

  it('places the demo alert inside the page shell', () => {
    const { element } = setup();

    expect(element.querySelector('app-page-shell app-alert')).not.toBeNull();
  });

  it('navigates to the selected flow when a row is clicked', () => {
    const { element, navigate } = setup();

    (element.querySelector('.tbl__row--clickable') as HTMLElement).click();

    expect(navigate).toHaveBeenCalledWith(['/workflow/flows', 'translation.chapter']);
  });
});
