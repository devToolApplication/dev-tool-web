import type { Meta, StoryObj } from '@storybook/angular-vite';
import { moduleMetadata } from '@storybook/angular-vite';
import { SharedModule } from '@shared/shared.module';
import { BpmnEditorComponent } from './bpmn-editor.component';

const xml = `<?xml version="1.0" encoding="UTF-8"?>
<bpmn:definitions xmlns:bpmn="http://www.omg.org/spec/BPMN/20100524/MODEL" xmlns:bpmndi="http://www.omg.org/spec/BPMN/20100524/DI" xmlns:dc="http://www.omg.org/spec/DD/20100524/DC" xmlns:di="http://www.omg.org/spec/DD/20100524/DI" xmlns:dt="urn:devtool:flow" id="Definitions_1" targetNamespace="urn:devtool:flow">
  <bpmn:process id="Process_1" isExecutable="false">
    <bpmn:startEvent id="StartEvent_1" name="Bắt đầu" />
    <bpmn:serviceTask id="Task_1" name="Dịch chương" dt:block="translate" />
    <bpmn:endEvent id="EndEvent_1" name="Xong" />
    <bpmn:sequenceFlow id="Flow_1" sourceRef="StartEvent_1" targetRef="Task_1" />
    <bpmn:sequenceFlow id="Flow_2" sourceRef="Task_1" targetRef="EndEvent_1" />
  </bpmn:process>
  <bpmndi:BPMNDiagram id="BPMNDiagram_1">
    <bpmndi:BPMNPlane id="BPMNPlane_1" bpmnElement="Process_1">
      <bpmndi:BPMNShape id="StartEvent_1_di" bpmnElement="StartEvent_1"><dc:Bounds x="120" y="160" width="36" height="36" /></bpmndi:BPMNShape>
      <bpmndi:BPMNShape id="Task_1_di" bpmnElement="Task_1"><dc:Bounds x="220" y="138" width="100" height="80" /></bpmndi:BPMNShape>
      <bpmndi:BPMNShape id="EndEvent_1_di" bpmnElement="EndEvent_1"><dc:Bounds x="390" y="160" width="36" height="36" /></bpmndi:BPMNShape>
      <bpmndi:BPMNEdge id="Flow_1_di" bpmnElement="Flow_1"><di:waypoint x="156" y="178" /><di:waypoint x="220" y="178" /></bpmndi:BPMNEdge>
      <bpmndi:BPMNEdge id="Flow_2_di" bpmnElement="Flow_2"><di:waypoint x="320" y="178" /><di:waypoint x="390" y="178" /></bpmndi:BPMNEdge>
    </bpmndi:BPMNPlane>
  </bpmndi:BPMNDiagram>
</bpmn:definitions>`;

const meta: Meta<BpmnEditorComponent> = {
  title: 'Shared/Patterns/BpmnEditor',
  component: BpmnEditorComponent,
  decorators: [moduleMetadata({ imports: [SharedModule] })],
};
export default meta;
type Story = StoryObj<BpmnEditorComponent>;

export const Editable: Story = { args: { xml } };
export const ReadOnly: Story = { args: { xml, readOnly: true } };
export const MarkedProblem: Story = { args: { xml, markedIds: ['Task_1'] } };
export const RunMarkers: Story = {
  args: {
    xml,
    readOnly: true,
    elementMarkers: [{ id: 'Task_1', marker: 'app-bpmn-run-running' }],
    overlays: [{ id: 'Task_1', label: '×2', className: 'app-bpmn-overlay--running' }],
  },
};
