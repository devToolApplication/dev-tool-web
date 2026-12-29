import { Group, SelectEntry } from '@bpmn-io/properties-panel';
import { propertyGroup } from './provider.types';
import type {
  PropertiesElement,
  PropertiesGroup,
  PropertiesModeling,
  PropertiesPanelService,
} from './provider.types';
import type { BpmnPanelContext } from '../bpmn-editor.models';

export class ServiceTaskPropertiesProvider {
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
      if (element.type !== 'bpmn:ServiceTask' || element.businessObject.aiTask === true)
        return groups;

      const options = this.functionOptions(element);
      const entry = {
        id: 'service-implementation',
        component: (props: { readonly element: PropertiesElement }) =>
          SelectEntry({
            ...props,
            id: 'service-implementation',
            label: this.panel.labels.implementation,
            getValue: (target: PropertiesElement) => target.businessObject.implementation ?? '',
            getOptions: () => options,
            setValue: (value: string) => this.setImplementation(props.element, value),
          }),
      };
      return [
        ...groups,
        propertyGroup('implementation', this.panel.labels.implementation, [entry], Group),
      ];
    };
  }

  setImplementation(element: PropertiesElement, implementation: string): void {
    this.modeling.updateProperties(element, { implementation });
  }

  functionOptions(
    element: PropertiesElement,
  ): readonly { readonly label: string; readonly value: string }[] {
    const options = this.panel.functions.map((value) => ({ label: value, value }));
    const current = element.businessObject.implementation;
    if (current && !options.some((option) => option.value === current))
      options.push({ label: current, value: current });
    return options;
  }
}

export const SERVICE_TASK_PROPERTIES_MODULE = {
  __init__: ['serviceTaskPropertiesProvider'],
  serviceTaskPropertiesProvider: ['type', ServiceTaskPropertiesProvider],
};
