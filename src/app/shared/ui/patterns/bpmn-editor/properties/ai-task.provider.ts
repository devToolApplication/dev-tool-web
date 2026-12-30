import { Group, NumberFieldEntry, SelectEntry, TextFieldEntry } from '@bpmn-io/properties-panel';
import { jsx } from '@bpmn-io/properties-panel/preact/jsx-runtime';
import type { BpmnPanelContext } from '../bpmn-editor.models';
import { getBlockName, modelValue, parseModelValue, propertyGroup } from './provider.types';
import type {
  PropertiesElement,
  PropertiesPanelEvents,
  PropertiesPanelService,
  PropertiesModeling,
} from './provider.types';

export class AiTaskPropertiesProvider {
  static $inject = [
    'propertiesPanel',
    'bpmnEditorPanel',
    'bpmnEditorPanelEvents',
    'modeling',
    'debounceInput',
  ];

  constructor(
    propertiesPanel: PropertiesPanelService,
    private readonly panel: BpmnPanelContext,
    private readonly events: PropertiesPanelEvents,
    private readonly modeling: PropertiesModeling,
    private readonly debounce: (
      callback: (...args: unknown[]) => unknown,
    ) => (...args: unknown[]) => unknown,
  ) {
    propertiesPanel.registerProvider(1000, this);
  }

  getGroups(element: PropertiesElement) {
    return (groups: readonly import('./provider.types').PropertiesGroup[]) => {
      if (element.type === 'bpmn:ExclusiveGateway' && element.businessObject.block === 'rounds') {
        return [
          ...groups,
          propertyGroup(
            'rounds',
            this.panel.labels.rounds,
            [
              {
                id: 'ai-max-rounds',
                component: (props: { readonly element: PropertiesElement }) =>
                  NumberFieldEntry({
                    ...props,
                    id: 'ai-max-rounds',
                    label: this.panel.labels.rounds,
                    debounce: this.debounce,
                    getValue: (target: PropertiesElement) => target.businessObject.maxRounds ?? '',
                    setValue: (value: number) => this.setMaxRounds(props.element, value),
                  }),
              },
            ],
            Group,
          ),
        ];
      }
      const isAiTask =
        element.type === 'bpmn:ServiceTask' &&
        (element.businessObject.aiTask === true ||
          Object.values(this.panel.blocks)
            .flat()
            .some(
              (candidate) => candidate.key === element.businessObject.block && candidate.usesAi,
            ));
      if (!isAiTask) return groups;

      const block = element.businessObject.block ?? '';
      const blockModels = this.panel.modelsByBlock.get(block);
      const storedPair = this.resolveModel(element);
      const selectedModel = storedPair ? modelValue(storedPair.provider, storedPair.model) : '';
      const modelOptions = this.modelOptions(element);

      const blockOptions: Array<
        | { readonly label: string; readonly value: string }
        | {
            readonly label: string;
            readonly children: readonly { readonly label: string; readonly value: string }[];
          }
      > = Object.entries(this.panel.blocks)
        .map(([service, candidates]) => ({
          label: service,
          children: candidates
            .filter((candidate) => candidate.usesAi)
            .map((candidate) => ({
              label: candidate.name,
              value: candidate.key,
            })),
        }))
        .filter((option) => option.children.length > 0);
      const selectedBlock = Object.values(this.panel.blocks)
        .flat()
        .find((candidate) => candidate.key === block);
      if (
        block &&
        !blockOptions.some(
          (option) => 'children' in option && option.children.some((child) => child.value === block),
        )
      ) {
        blockOptions.push({ label: getBlockName(this.panel, block), value: block });
      }
      const labels = this.panel.labels;
      const aiEntries = [
        {
          id: 'ai-block',
          component: (props: { readonly element: PropertiesElement }) =>
            SelectEntry({
              ...props,
              id: 'ai-block',
              label: labels.block,
              getValue: (target: PropertiesElement) => target.businessObject.block ?? '',
              getOptions: () => blockOptions,
              setValue: (value: string) => {
                this.chooseBlock(props.element, value);
              },
            }),
        },
        {
          id: 'ai-model',
          component: (props: { readonly element: PropertiesElement }) =>
            SelectEntry({
              ...props,
              id: 'ai-model',
              label: labels.model,
              getValue: () =>
                selectedModel ||
                (element.businessObject.modelRole
                  ? `role:${element.businessObject.modelRole}`
                  : ''),
              getOptions: () => modelOptions,
              disabled: !blockModels?.models.length,
              setValue: (value: string) => {
                const model = parseModelValue(value);
                if (!model) return;
                this.chooseModel(props.element, model);
              },
            }),
        },
        {
          id: 'ai-retry-delays',
          component: (props: { readonly element: PropertiesElement }) =>
            TextFieldEntry({
              ...props,
              id: 'ai-retry-delays',
              label: labels.retryDelays,
              debounce: this.debounce,
              getValue: (target: PropertiesElement) => target.businessObject.retryDelays ?? '',
              setValue: (value: string) => this.setRetryDelays(props.element, value),
            }),
        },
        {
          id: 'ai-needs-gives',
          component: (props: { readonly element: PropertiesElement }) =>
            TextFieldEntry({
              ...props,
              id: 'ai-needs-gives',
              label: labels.needsGives,
              debounce: this.debounce,
              getValue: () =>
                `${labels.needs}: ${selectedBlock?.needs.map((tag) => tag.label).join(', ') ?? ''} · ${labels.gives}: ${selectedBlock?.gives.map((tag) => tag.label).join(', ') ?? ''}`,
              setValue: () => undefined,
              disabled: true,
            }),
        },
      ];
      const blockPrompts = selectedBlock?.prompts ?? [];
      const promptEntries = blockPrompts.map((prompt) => ({
        id: `ai-prompt-${prompt.key}`,
        component: (props: { readonly element: PropertiesElement }) =>
          jsx('div', {
            class: 'app-bpmn-editor__prompt-entry',
            children: [
              jsx('span', { children: prompt.name }),
              jsx('button', {
                type: 'button',
                class: 'bio-properties-panel-btn app-bpmn-editor__prompt-button',
                onClick: () => this.requestPrompt(props.element, prompt.key),
                children: labels.editPrompt,
              }),
            ],
          }),
      }));
      return [
        ...groups,
        propertyGroup('ai', labels.ai, aiEntries, Group),
        ...(promptEntries.length
          ? [propertyGroup('prompt', labels.prompt, promptEntries, Group)]
          : []),
      ];
    };
  }

  chooseBlock(element: PropertiesElement, blockKey: string): void {
    this.modeling.updateProperties(element, { 'dt:block': blockKey });
    this.events.blockChosen(blockKey);
  }

  resolveModel(element: PropertiesElement) {
    if (element.businessObject.provider && element.businessObject.model) {
      return { provider: element.businessObject.provider, model: element.businessObject.model };
    }
    const alias = element.businessObject.modelRole;
    const aliases = this.panel.modelsByBlock.get(element.businessObject.block ?? '')?.aliases;
    return alias && aliases && Object.hasOwn(aliases, alias) ? (aliases[alias] ?? null) : null;
  }

  modelOptions(
    element: PropertiesElement,
  ): readonly { readonly label: string; readonly value: string }[] {
    const blockModels = this.panel.modelsByBlock.get(element.businessObject.block ?? '');
    const options = (blockModels?.models ?? []).map((option) => ({
      label: `${option.provider} / ${option.model}`,
      value: modelValue(option.provider, option.model),
    }));
    const resolved = this.resolveModel(element);
    const selectedModel = resolved ? modelValue(resolved.provider, resolved.model) : '';
    if (resolved && !options.some((option) => option.value === selectedModel)) {
      options.push({ label: `${resolved.provider} / ${resolved.model}`, value: selectedModel });
    } else if (element.businessObject.modelRole && !resolved) {
      options.push({
        label: element.businessObject.modelRole,
        value: `role:${element.businessObject.modelRole}`,
      });
    }
    return options;
  }

  chooseModel(
    element: PropertiesElement,
    model: { readonly provider: string; readonly model: string },
  ): void {
    this.modeling.updateProperties(element, {
      'dt:provider': model.provider,
      'dt:model': model.model,
      'dt:modelRole': null,
    });
  }

  setRetryDelays(element: PropertiesElement, retryDelays: string): void {
    this.modeling.updateProperties(element, { 'dt:retryDelays': retryDelays });
  }

  setMaxRounds(element: PropertiesElement, maxRounds: number): void {
    this.modeling.updateProperties(element, { 'dt:maxRounds': maxRounds });
  }

  requestPrompt(element: PropertiesElement, promptKey: string): void {
    this.events.promptRequested({ nodeId: element.id, promptKey });
  }
}

export const AI_TASK_PROPERTIES_MODULE = {
  __init__: ['aiTaskPropertiesProvider'],
  aiTaskPropertiesProvider: ['type', AiTaskPropertiesProvider],
};
