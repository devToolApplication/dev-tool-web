import { CheckboxEntry, Group, NumberFieldEntry, TextFieldEntry } from '@bpmn-io/properties-panel';
import { propertyGroup } from './provider.types';
import type {
  PropertiesElement,
  PropertiesGroup,
  PropertiesModeling,
  PropertiesPanelService,
} from './provider.types';
import type { BpmnPanelContext } from '../bpmn-editor.models';

export class SequenceFlowPropertiesProvider {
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
      if (element.type !== 'bpmn:SequenceFlow' || !element.source?.type.endsWith('Gateway'))
        return groups;
      const edge = element.businessObject;
      const entries = [
        {
          id: 'sequence-when',
          component: (props: { readonly element: PropertiesElement }) =>
            TextFieldEntry({
              ...props,
              id: 'sequence-when',
              label: this.panel.labels.when,
              debounce: this.debounce,
              getValue: (target: PropertiesElement) => target.businessObject.when ?? '',
              setValue: (value: string) => this.setWhen(props.element, value),
            }),
        },
        {
          id: 'sequence-condition',
          component: (props: { readonly element: PropertiesElement }) =>
            TextFieldEntry({
              ...props,
              id: 'sequence-condition',
              label: this.panel.labels.condition,
              debounce: this.debounce,
              getValue: (target: PropertiesElement) => target.businessObject.condition ?? '',
              setValue: (value: string) => this.setCondition(props.element, value),
            }),
        },
        {
          id: 'sequence-order',
          component: (props: { readonly element: PropertiesElement }) =>
            NumberFieldEntry({
              ...props,
              id: 'sequence-order',
              label: this.panel.labels.order,
              debounce: this.debounce,
              getValue: (target: PropertiesElement) => target.businessObject.order ?? '',
              setValue: (value: number) => this.setOrder(props.element, value),
            }),
        },
        {
          id: 'sequence-default',
          component: (props: { readonly element: PropertiesElement }) =>
            CheckboxEntry({
              ...props,
              id: 'sequence-default',
              label: this.panel.labels.default,
              getValue: () => element.source?.businessObject.default?.id === edge.id,
              setValue: (value: boolean) => this.setDefault(element, value),
            }),
        },
      ];
      return [
        ...groups,
        propertyGroup('sequence-flow', this.panel.labels.condition, entries, Group),
      ];
    };
  }

  setWhen(element: PropertiesElement, when: string): void {
    this.modeling.updateProperties(element, { 'dt:when': when });
  }

  setCondition(element: PropertiesElement, condition: string): void {
    this.modeling.updateProperties(element, { 'dt:condition': condition, 'dt:when': null });
  }

  setOrder(element: PropertiesElement, order: number): void {
    this.modeling.updateProperties(element, { 'dt:order': order });
  }

  setDefault(element: PropertiesElement, isDefault: boolean): void {
    if (!element.source) return;
    if (isDefault) {
      this.modeling.updateProperties(element, { 'dt:condition': null, 'dt:when': null });
    }
    this.modeling.updateProperties(element.source, {
      default: isDefault ? element.businessObject : null,
    });
  }
}

export const SEQUENCE_FLOW_PROPERTIES_MODULE = {
  __init__: ['sequenceFlowPropertiesProvider'],
  sequenceFlowPropertiesProvider: ['type', SequenceFlowPropertiesProvider],
};
