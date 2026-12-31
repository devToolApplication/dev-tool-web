import { Group, NumberFieldEntry, SelectEntry, TextFieldEntry } from '@bpmn-io/properties-panel';
import { jsx } from '@bpmn-io/properties-panel/preact/jsx-runtime';
import type { BpmnPanelContext } from '../bpmn-editor.models';
import { getBlockName, propertyGroup } from './provider.types';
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
      const selectedProvider = this.selectedProvider(element);
      const hasOfferedModels = blockModels?.models.some(
        (option) => option.provider === selectedProvider,
      ) ?? false;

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
          id: 'ai-provider',
          component: (props: { readonly element: PropertiesElement }) =>
            SelectEntry({
              ...props,
              id: 'ai-provider',
              label: labels.provider,
              getValue: (target: PropertiesElement) => this.selectedProvider(target),
              getOptions: () => this.providerOptions(props.element),
              setValue: (value: string) => {
                this.chooseProvider(props.element, value);
              },
            }),
        },
        {
          id: 'ai-model',
          component: (props: { readonly element: PropertiesElement }) =>
            jsx('div', {
              children: [
                SelectEntry({
                  ...props,
                  id: 'ai-model',
                  label: labels.model,
                  getValue: (target: PropertiesElement) =>
                    this.selectedModel(target, this.selectedProvider(target)),
                  getOptions: (target: PropertiesElement) =>
                    this.modelOptions(target, this.selectedProvider(target)),
                  disabled: !hasOfferedModels,
                  setValue: (value: string) => {
                    const currentProvider = this.selectedProvider(props.element);
                    if (!value || currentProvider.startsWith('role:')) return;
                    this.chooseModel(props.element, {
                      provider: currentProvider,
                      model: value,
                    });
                  },
                }),
                blockModels && selectedProvider && !selectedProvider.startsWith('role:') && !hasOfferedModels
                  ? jsx('small', {
                      class: 'bio-properties-panel-description',
                      children: labels.noModelsAvailable,
                    })
                  : null,
              ],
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

  selectedProvider(element: PropertiesElement): string {
    const storedPair = this.resolveExplicitModel(element);
    if (storedPair) return storedPair.provider;
    const role = element.businessObject.modelRole ?? this.defaultModelRole(element);
    return role ? `role:${role}` : '';
  }

  private selectedModel(element: PropertiesElement, provider: string): string {
    return element.businessObject.provider === provider ? (element.businessObject.model ?? '') : '';
  }

  providerOptions(
    element: PropertiesElement,
  ): readonly { readonly label: string; readonly value: string }[] {
    const labels = this.panel.labels;
    const defaultRole = this.defaultModelRole(element);
    const options = defaultRole ? [{ label: defaultRole, value: `role:${defaultRole}` }] : [];
    options.push(
      { label: labels.claude, value: 'claude' },
      { label: labels.codex, value: 'codex' },
      { label: labels.agy, value: 'agy' },
    );
    const storedRole = element.businessObject.modelRole;
    if (storedRole && storedRole !== defaultRole) {
      options.push({ label: storedRole, value: `role:${storedRole}` });
    }
    const storedPair = this.resolveExplicitModel(element);
    if (storedPair && !options.some((option) => option.value === storedPair.provider)) {
      options.push({ label: storedPair.provider, value: storedPair.provider });
    }
    return options;
  }

  modelOptions(
    element: PropertiesElement,
    provider = this.selectedProvider(element),
  ): readonly { readonly label: string; readonly value: string }[] {
    const blockModels = this.panel.modelsByBlock.get(element.businessObject.block ?? '');
    if (!provider || provider.startsWith('role:')) return [];
    const options = (blockModels?.models ?? [])
      .filter((option) => option.provider === provider)
      .map((option) => ({ label: option.model, value: option.model }));
    const resolved = this.resolveExplicitModel(element);
    if (
      resolved?.provider === provider &&
      !options.some((option) => option.value === resolved.model)
    ) {
      options.push({ label: resolved.model, value: resolved.model });
    }
    return options;
  }

  chooseProvider(element: PropertiesElement, provider: string): void {
    if (provider.startsWith('role:')) {
      const role = provider.slice('role:'.length);
      if (!role) return;
      this.modeling.updateProperties(element, {
        'dt:provider': null,
        'dt:model': null,
        'dt:modelRole': role,
      });
      return;
    }
    const firstModel = this.panel.modelsByBlock
      .get(element.businessObject.block ?? '')
      ?.models.find((option) => option.provider === provider);
    if (!firstModel) return;
    this.chooseModel(element, firstModel);
  }

  chooseModel(
    element: PropertiesElement,
    model: { readonly provider: string; readonly model: string },
  ): void {
    if (!model.provider || !model.model) return;
    this.modeling.updateProperties(element, {
      'dt:provider': model.provider,
      'dt:model': model.model,
      'dt:modelRole': null,
    });
  }

  private resolveExplicitModel(element: PropertiesElement) {
    if (element.businessObject.provider && element.businessObject.model) {
      return { provider: element.businessObject.provider, model: element.businessObject.model };
    }
    return null;
  }

  private defaultModelRole(element: PropertiesElement): string | null {
    const blockKey = element.businessObject.block ?? '';
    for (const blocks of Object.values(this.panel.blocks)) {
      const block = blocks.find((candidate) => candidate.key === blockKey);
      if (block) return block.defaultModelRole ?? null;
    }
    return null;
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
