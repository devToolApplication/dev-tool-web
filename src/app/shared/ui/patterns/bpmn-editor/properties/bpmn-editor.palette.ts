import type { BpmnPanelContext } from '../bpmn-editor.models';

interface PaletteService {
  registerProvider(
    priority: number,
    provider: { getPaletteEntries(): Readonly<Record<string, unknown>> },
  ): void;
}

interface BpmnFactory {
  create(
    type: string,
    properties: Readonly<Record<string, unknown>>,
  ): { set(name: string, value: unknown): void };
}

interface ElementFactory {
  createShape(properties: Readonly<Record<string, unknown>>): unknown;
}

interface CreateService {
  start(event: Event, shape: unknown): void;
}

export class BpmnEditorPaletteProvider {
  static $inject = ['palette', 'bpmnEditorPanel', 'bpmnFactory', 'elementFactory', 'create'];

  constructor(
    palette: PaletteService,
    private readonly panel: BpmnPanelContext,
    private readonly bpmnFactory: BpmnFactory,
    private readonly elementFactory: ElementFactory,
    private readonly create: CreateService,
  ) {
    palette.registerProvider(500, this);
  }

  getPaletteEntries() {
    return {
      'devtool.ai-task': {
        group: 'activity',
        className: 'bpmn-icon-service-task',
        title: this.panel.labels.aiTask,
        action: {
          click: (event: Event) => this.start(event),
          dragstart: (event: Event) => this.start(event),
        },
      },
    };
  }

  private start(event: Event): void {
    const businessObject = this.bpmnFactory.create('bpmn:ServiceTask', {});
    businessObject.set('dt:aiTask', true);
    const shape = this.elementFactory.createShape({ type: 'bpmn:ServiceTask', businessObject });
    this.create.start(event, shape);
  }
}

export const BPMN_EDITOR_PALETTE_MODULE = {
  __init__: ['bpmnEditorPaletteProvider'],
  bpmnEditorPaletteProvider: ['type', BpmnEditorPaletteProvider],
};
