import type { PropertiesElement, PropertiesGroup, PropertiesPanelService } from './provider.types';

const ALLOWED_GROUPS: Readonly<Record<string, readonly string[]>> = {
  'bpmn:ServiceTask': ['general', 'documentation', 'implementation', 'ai', 'prompt'],
  'bpmn:SequenceFlow': ['general', 'sequence-flow'],
  'bpmn:EndEvent': ['general', 'end-behavior'],
  'bpmn:ExclusiveGateway': ['general', 'rounds'],
  'bpmn:IntermediateCatchEvent': ['general', 'wait'],
};

export class FilterGroupsProvider {
  static $inject = ['propertiesPanel'];

  constructor(propertiesPanel: PropertiesPanelService) {
    propertiesPanel.registerProvider(0, this);
  }

  getGroups(element: PropertiesElement) {
    return (groups: readonly PropertiesGroup[]) => {
      const allowed = ALLOWED_GROUPS[element.type];
      const isAiTask =
        element.type === 'bpmn:ServiceTask' &&
        (element.businessObject.aiTask === true ||
          (element.businessObject.block !== undefined &&
            groups.some((group) => group.id === 'ai')));
      const visible = isAiTask ? ['ai', 'prompt'] : allowed;
      return groups.filter((group) => {
        const groupId = group.id.toLowerCase();
        if (groupId.startsWith('camunda') || groupId.startsWith('zeebe')) return false;
        return !visible || visible.includes(group.id);
      });
    };
  }
}

export const FILTER_GROUPS_MODULE = {
  __init__: ['filterGroupsProvider'],
  filterGroupsProvider: ['type', FilterGroupsProvider],
};
