import { Group, SelectEntry } from '@bpmn-io/properties-panel';
import { propertyGroup } from './provider.types';
import type {
  PropertiesElement,
  PropertiesGroup,
  PropertiesModeling,
  PropertiesPanelService,
} from './provider.types';
import type { BpmnPanelContext } from '../bpmn-editor.models';

export class EndEventPropertiesProvider {
  static $inject = ['propertiesPanel', 'bpmnEditorPanel', 'modeling'];

  constructor(
    propertiesPanel: PropertiesPanelService,
    private readonly panel: BpmnPanelContext,
    private readonly modeling: PropertiesModeling,
  ) {
    propertiesPanel.registerProvider(1000, this);
  }

  getGroups(element: PropertiesElement) {
    return (groups: readonly PropertiesGroup[]) => {
      if (element.type !== 'bpmn:EndEvent') return groups;
      const entries = [
        {
          id: 'end-behavior',
          component: (props: { readonly element: PropertiesElement }) =>
            SelectEntry({
              ...props,
              id: 'end-behavior',
              label: this.panel.labels.endBehavior,
              getValue: (target: PropertiesElement) => target.businessObject.block ?? '',
              getOptions: () => [
                { label: this.panel.labels.done, value: 'done' },
                { label: this.panel.labels.stop, value: 'stop' },
              ],
              setValue: (value: string) => this.setBehavior(props.element, value),
            }),
        },
      ];
      return [
        ...groups,
        propertyGroup('end-behavior', this.panel.labels.endBehavior, entries, Group),
      ];
    };
  }

  setBehavior(element: PropertiesElement, behavior: string): void {
    if (behavior === 'done' || behavior === 'stop') {
      this.modeling.updateProperties(element, { 'dt:block': behavior });
    }
  }
}

export const END_EVENT_PROPERTIES_MODULE = {
  __init__: ['endEventPropertiesProvider'],
  endEventPropertiesProvider: ['type', EndEventPropertiesProvider],
};
