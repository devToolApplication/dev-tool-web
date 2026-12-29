import { Group, NumberFieldEntry } from '@bpmn-io/properties-panel';
import { propertyGroup } from './provider.types';
import type {
  PropertiesElement,
  PropertiesGroup,
  PropertiesModeling,
  PropertiesPanelService,
} from './provider.types';
import type { BpmnPanelContext } from '../bpmn-editor.models';

export class WaitEventPropertiesProvider {
  static $inject = ['propertiesPanel', 'bpmnEditorPanel', 'modeling', 'debounceInput'];

  constructor(
    propertiesPanel: PropertiesPanelService,
    private readonly panel: BpmnPanelContext,
    private readonly modeling: PropertiesModeling,
    private readonly debounce: (
      callback: (...args: unknown[]) => unknown,
    ) => (...args: unknown[]) => unknown,
  ) {
    propertiesPanel.registerProvider(1000, this);
  }

  getGroups(element: PropertiesElement) {
    return (groups: readonly PropertiesGroup[]) => {
      if (element.type !== 'bpmn:IntermediateCatchEvent' || element.businessObject.block !== 'wait') {
        return groups;
      }
      return [
        ...groups,
        propertyGroup('wait', this.panel.labels.maxWait, [
          {
            id: 'wait-max-minutes',
            component: (props: { readonly element: PropertiesElement }) =>
              NumberFieldEntry({
                ...props,
                id: 'wait-max-minutes',
                label: this.panel.labels.maxWait,
                debounce: this.debounce,
                getValue: (target: PropertiesElement) => target.businessObject.maxWaitMinutes ?? 11520,
                setValue: (value: number) => this.setMaxWait(props.element, value),
              }),
          },
        ], Group),
      ];
    };
  }

  setMaxWait(element: PropertiesElement, minutes: number): void {
    if (Number.isInteger(minutes) && minutes >= 1 && minutes <= 2_147_483_647) {
      this.modeling.updateProperties(element, { 'dt:maxWaitMinutes': minutes });
    }
  }
}

export const WAIT_EVENT_PROPERTIES_MODULE = {
  __init__: ['waitEventPropertiesProvider'],
  waitEventPropertiesProvider: ['type', WaitEventPropertiesProvider],
};
