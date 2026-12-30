import type { BpmnPanelContext } from '../bpmn-editor.models';
import type { PropertiesElement } from './provider.types';

interface ContextPadService {
  registerProvider(
    priority: number,
    provider: {
      getContextPadEntries(element: PropertiesElement): Readonly<Record<string, unknown>>;
    },
  ): void;
}

interface BoundaryFactory {
  create(
    type: string,
    properties: Readonly<Record<string, unknown>>,
  ): { set(name: string, value: unknown): void };
}

interface ContextElementFactory {
  createShape(properties: Readonly<Record<string, unknown>>): unknown;
}

interface ContextCreateService {
  start(event: Event, shape: unknown, hints: { readonly source: PropertiesElement }): void;
}

export class ErrorBoundaryContextPadProvider {
  static $inject = ['contextPad', 'bpmnEditorPanel', 'bpmnFactory', 'elementFactory', 'create'];

  constructor(
    contextPad: ContextPadService,
    private readonly panel: BpmnPanelContext,
    private readonly bpmnFactory: BoundaryFactory,
    private readonly elementFactory: ContextElementFactory,
    private readonly create: ContextCreateService,
  ) {
    contextPad.registerProvider(500, this);
  }

  getContextPadEntries(element: PropertiesElement) {
    if (!['bpmn:Task', 'bpmn:ServiceTask', 'bpmn:UserTask'].includes(element.type)) return {};
    return {
      'devtool.error-boundary-event': {
        group: 'event',
        className: 'bpmn-icon-intermediate-event-catch-error',
        title: this.panel.labels.errorBoundary,
        action: {
          click: (event: Event) => {
            const businessObject = this.bpmnFactory.create('bpmn:BoundaryEvent', {
              cancelActivity: true,
            });
            businessObject.set('attachedToRef', element.businessObject);
            businessObject.set('eventDefinitions', [
              this.bpmnFactory.create('bpmn:ErrorEventDefinition', {}),
            ]);
            const shape = this.elementFactory.createShape({
              type: 'bpmn:BoundaryEvent',
              businessObject,
            });
            this.create.start(event, shape, { source: element });
          },
        },
      },
    };
  }
}

export const ERROR_BOUNDARY_CONTEXT_PAD_MODULE = {
  __init__: ['errorBoundaryContextPadProvider'],
  errorBoundaryContextPadProvider: ['type', ErrorBoundaryContextPadProvider],
};
