import { describe, expect, it, vi } from 'vitest';
import { EMPTY_BPMN_PANEL } from '../bpmn-editor.models';
import type { PropertiesElement, PropertiesGroup } from './provider.types';
import { WaitEventPropertiesProvider } from './wait-event.provider';

describe('WaitEventPropertiesProvider', () => {
  const element: PropertiesElement = {
    id: 'wait',
    type: 'bpmn:IntermediateCatchEvent',
    businessObject: { block: 'wait', maxWaitMinutes: 4320 },
  };

  it('shows a max-wait field only for workflow wait events', () => {
    let provider: WaitEventPropertiesProvider | undefined;
    new WaitEventPropertiesProvider(
      { registerProvider: (_priority, registered) => { provider = registered as WaitEventPropertiesProvider; } },
      { ...EMPTY_BPMN_PANEL, labels: { ...EMPTY_BPMN_PANEL.labels, maxWait: 'Max wait' } },
      { updateProperties: vi.fn() },
      (callback) => callback,
    );

    expect(provider?.getGroups(element)([]).map((group: PropertiesGroup) => group.id)).toEqual(['wait']);
    expect(provider?.getGroups({ ...element, businessObject: { block: 'other' } })([])).toEqual([]);
  });

  it('persists only integer wait minutes inside the server integer bounds', () => {
    const updateProperties = vi.fn();
    const provider = new WaitEventPropertiesProvider(
      { registerProvider: () => undefined },
      EMPTY_BPMN_PANEL,
      { updateProperties },
      (callback) => callback,
    );

    provider.setMaxWait(element, 1440);
    provider.setMaxWait(element, 0);
    provider.setMaxWait(element, 1.5);

    expect(updateProperties).toHaveBeenCalledOnce();
    expect(updateProperties).toHaveBeenCalledWith(element, { 'dt:maxWaitMinutes': 1440 });
  });
});
