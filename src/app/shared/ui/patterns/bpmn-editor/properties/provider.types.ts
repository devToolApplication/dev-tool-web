import type { BpmnPanelContext } from '../bpmn-editor.models';

export interface PropertiesElement {
  readonly id: string;
  readonly type: string;
  readonly source?: PropertiesElement;
  readonly businessObject: {
    readonly $type?: string;
    readonly id?: string;
    readonly block?: string;
    readonly maxWaitMinutes?: number;
    readonly aiTask?: boolean;
    readonly provider?: string;
    readonly model?: string;
    readonly modelRole?: string;
    readonly retryDelays?: string;
    readonly maxRounds?: number;
    readonly when?: string;
    readonly condition?: string;
    readonly order?: number;
    readonly implementation?: string;
    readonly isDefault?: boolean;
    readonly default?: { readonly id?: string };
  };
}

export interface PropertiesPanelService {
  registerProvider(
    priority: number,
    provider: {
      getGroups(
        element: PropertiesElement,
      ): (groups: readonly PropertiesGroup[]) => readonly PropertiesGroup[];
    },
  ): void;
}

export interface PropertiesGroup {
  readonly id: string;
  readonly label: string;
  readonly component: unknown;
  readonly entries: readonly PropertiesEntry[];
}

export interface PropertiesEntry {
  readonly id: string;
  readonly component: (props: { readonly element: PropertiesElement }) => unknown;
}

export interface PropertiesModeling {
  updateProperties(element: PropertiesElement, properties: Readonly<Record<string, unknown>>): void;
}

export interface PropertiesPanelEvents {
  blockChosen(blockKey: string): void;
  promptRequested(event: { readonly nodeId: string; readonly promptKey: string }): void;
}

export interface PropertiesProviderContext {
  readonly panel: BpmnPanelContext;
  readonly events: PropertiesPanelEvents;
  readonly modeling: PropertiesModeling;
}

export function propertyGroup(
  id: string,
  label: string,
  entries: readonly PropertiesEntry[],
  component: unknown,
): PropertiesGroup {
  return { id, label, entries, component };
}

export function modelValue(provider: string, model: string): string {
  return JSON.stringify([provider, model]);
}

export function parseModelValue(
  value: string,
): { readonly provider: string; readonly model: string } | null {
  try {
    const parsed: unknown = JSON.parse(value);
    if (
      Array.isArray(parsed) &&
      parsed.length === 2 &&
      parsed.every((part) => typeof part === 'string')
    ) {
      return { provider: parsed[0], model: parsed[1] };
    }
  } catch {
    return null;
  }
  return null;
}

export function getBlockName(
  panel: import('../bpmn-editor.models').BpmnPanelContext,
  blockKey: string,
): string {
  for (const blocks of Object.values(panel.blocks)) {
    const block = blocks.find((candidate) => candidate.key === blockKey);
    if (block) return block.name;
  }
  return blockKey;
}
