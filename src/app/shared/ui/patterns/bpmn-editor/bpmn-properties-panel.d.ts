// bpmn-js-properties-panel ships no TypeScript declarations.
declare module 'bpmn-js-properties-panel' {
  export const BpmnPropertiesPanelModule: unknown;
  export const BpmnPropertiesProviderModule: unknown;
  export function useService(type: string, strict?: boolean): unknown;
}

declare module '@bpmn-io/properties-panel' {
  export const Group: unknown;
  export function SelectEntry(props: {
    element: unknown;
    id: string;
    label: string;
    getValue: (element: never) => string;
    setValue: (value: string) => void;
    getOptions: (
      element: never,
    ) => readonly (
      | { readonly label: string; readonly value: string }
      | {
          readonly label: string;
          readonly children: readonly { readonly label: string; readonly value: string }[];
        }
    )[];
    disabled?: boolean;
  }): unknown;
  export function TextFieldEntry(props: {
    element: unknown;
    id: string;
    label: string;
    getValue: (element: never) => string;
    setValue: (value: string) => void;
    disabled?: boolean;
    debounce?: (callback: (...args: unknown[]) => unknown) => (...args: unknown[]) => unknown;
  }): unknown;
  export function NumberFieldEntry(props: {
    element: unknown;
    id: string;
    label: string;
    getValue: (element: never) => number | string;
    setValue: (value: number) => void;
    debounce?: (callback: (...args: unknown[]) => unknown) => (...args: unknown[]) => unknown;
  }): unknown;
  export function CheckboxEntry(props: {
    element: unknown;
    id: string;
    label: string;
    getValue: (element: never) => boolean;
    setValue: (value: boolean) => void;
  }): unknown;
}

declare module '@bpmn-io/properties-panel/preact/jsx-runtime' {
  export function jsx(type: string, props: Record<string, unknown>, key?: string): unknown;
}

declare module '@bpmn-io/properties-panel/assets/properties-panel.css';
