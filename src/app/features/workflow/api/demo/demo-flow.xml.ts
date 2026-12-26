export const DEMO_FLOW_XML = `<?xml version="1.0" encoding="UTF-8"?>
<bpmn:definitions xmlns:bpmn="http://www.omg.org/spec/BPMN/20100524/MODEL"
  xmlns:bpmndi="http://www.omg.org/spec/BPMN/20100524/DI"
  xmlns:di="http://www.omg.org/spec/DD/20100524/DI"
  xmlns:dc="http://www.omg.org/spec/DD/20100524/DC"
  xmlns:dt="urn:devtool:flow"
  id="defs" targetNamespace="urn:devtool:flow">
  <bpmn:process id="novelTranslate.chapter" isExecutable="true">
    <bpmn:startEvent id="start" name="Bắt đầu" />
    <bpmn:serviceTask id="translate" name="Dịch chương" dt:block="translate" dt:modelRole="translate" />
    <bpmn:serviceTask id="qa" name="Chấm bản dịch" dt:block="qa" dt:modelRole="review" />
    <bpmn:exclusiveGateway id="result" name="Kết quả?" dt:block="branch" />
    <bpmn:serviceTask id="context" name="Ghi ngữ cảnh" dt:block="context" dt:modelRole="translate" />
    <bpmn:serviceTask id="summary" name="Tóm tắt chương" dt:block="summary" dt:modelRole="cheap" />
    <bpmn:serviceTask id="relations" name="Quan hệ nhân vật" dt:block="relations" dt:modelRole="cheap" />
    <bpmn:serviceTask id="events" name="Sự kiện" dt:block="events" dt:modelRole="fast" />
    <bpmn:endEvent id="end" name="Xong" dt:block="done" />
    <bpmn:endEvent id="blocked" name="Dừng: bị chặn" dt:block="stop" />
    <bpmn:exclusiveGateway id="rounds" name="Còn lượt sửa?" dt:block="rounds" dt:maxRounds="5" />
    <bpmn:serviceTask id="fix" name="Sửa theo góp ý" dt:block="fix" dt:modelRole="translate" />
    <bpmn:endEvent id="over" name="Dừng: quá 5 lượt" dt:block="stop" />
    <bpmn:sequenceFlow id="f1" sourceRef="start" targetRef="translate" />
    <bpmn:sequenceFlow id="f2" sourceRef="translate" targetRef="qa" />
    <bpmn:sequenceFlow id="f3" sourceRef="qa" targetRef="result" />
    <bpmn:sequenceFlow id="f4" sourceRef="result" targetRef="context" name="Đạt" dt:when="pass" />
    <bpmn:sequenceFlow id="f5" sourceRef="context" targetRef="summary" />
    <bpmn:sequenceFlow id="f6" sourceRef="summary" targetRef="relations" />
    <bpmn:sequenceFlow id="f7" sourceRef="relations" targetRef="events" />
    <bpmn:sequenceFlow id="f8" sourceRef="events" targetRef="end" />
    <bpmn:sequenceFlow id="f9" sourceRef="result" targetRef="blocked" name="Bị chặn" dt:when="blocked" />
    <bpmn:sequenceFlow id="f10" sourceRef="result" targetRef="rounds" name="Chưa đạt" dt:when="fail" />
    <bpmn:sequenceFlow id="f11" sourceRef="rounds" targetRef="fix" name="Còn lượt" dt:when="retry" />
    <bpmn:sequenceFlow id="f12" sourceRef="fix" targetRef="qa" />
    <bpmn:sequenceFlow id="f13" sourceRef="rounds" targetRef="over" name="Quá 5 lượt" dt:when="over" />
  </bpmn:process>
  <bpmndi:BPMNDiagram id="d">
    <bpmndi:BPMNPlane id="p" bpmnElement="novelTranslate.chapter">
      <bpmndi:BPMNShape id="start_di" bpmnElement="start"><dc:Bounds x="40" y="182" width="36" height="36" /><bpmndi:BPMNLabel><dc:Bounds x="13" y="222" width="90" height="14" /></bpmndi:BPMNLabel></bpmndi:BPMNShape>
      <bpmndi:BPMNShape id="translate_di" bpmnElement="translate"><dc:Bounds x="140" y="160" width="100" height="80" /></bpmndi:BPMNShape>
      <bpmndi:BPMNShape id="qa_di" bpmnElement="qa"><dc:Bounds x="300" y="160" width="100" height="80" /></bpmndi:BPMNShape>
      <bpmndi:BPMNShape id="result_di" bpmnElement="result"><dc:Bounds x="460" y="175" width="50" height="50" /><bpmndi:BPMNLabel><dc:Bounds x="418" y="220" width="90" height="14" /></bpmndi:BPMNLabel></bpmndi:BPMNShape>
      <bpmndi:BPMNShape id="context_di" bpmnElement="context"><dc:Bounds x="580" y="160" width="100" height="80" /></bpmndi:BPMNShape>
      <bpmndi:BPMNShape id="summary_di" bpmnElement="summary"><dc:Bounds x="740" y="160" width="100" height="80" /></bpmndi:BPMNShape>
      <bpmndi:BPMNShape id="relations_di" bpmnElement="relations"><dc:Bounds x="740" y="300" width="100" height="80" /></bpmndi:BPMNShape>
      <bpmndi:BPMNShape id="events_di" bpmnElement="events"><dc:Bounds x="740" y="440" width="100" height="80" /></bpmndi:BPMNShape>
      <bpmndi:BPMNShape id="end_di" bpmnElement="end"><dc:Bounds x="772" y="580" width="36" height="36" /><bpmndi:BPMNLabel><dc:Bounds x="745" y="620" width="90" height="14" /></bpmndi:BPMNLabel></bpmndi:BPMNShape>
      <bpmndi:BPMNShape id="blocked_di" bpmnElement="blocked"><dc:Bounds x="467" y="40" width="36" height="36" /><bpmndi:BPMNLabel><dc:Bounds x="440" y="18" width="90" height="14" /></bpmndi:BPMNLabel></bpmndi:BPMNShape>
      <bpmndi:BPMNShape id="rounds_di" bpmnElement="rounds"><dc:Bounds x="460" y="335" width="50" height="50" /><bpmndi:BPMNLabel><dc:Bounds x="445" y="390" width="90" height="14" /></bpmndi:BPMNLabel></bpmndi:BPMNShape>
      <bpmndi:BPMNShape id="fix_di" bpmnElement="fix"><dc:Bounds x="300" y="320" width="100" height="80" /></bpmndi:BPMNShape>
      <bpmndi:BPMNShape id="over_di" bpmnElement="over"><dc:Bounds x="620" y="342" width="36" height="36" /><bpmndi:BPMNLabel><dc:Bounds x="593" y="382" width="90" height="14" /></bpmndi:BPMNLabel></bpmndi:BPMNShape>
      <bpmndi:BPMNEdge id="f1_di" bpmnElement="f1"><di:waypoint x="76" y="200" /><di:waypoint x="140" y="200" /></bpmndi:BPMNEdge>
      <bpmndi:BPMNEdge id="f2_di" bpmnElement="f2"><di:waypoint x="240" y="200" /><di:waypoint x="300" y="200" /></bpmndi:BPMNEdge>
      <bpmndi:BPMNEdge id="f3_di" bpmnElement="f3"><di:waypoint x="400" y="200" /><di:waypoint x="460" y="200" /></bpmndi:BPMNEdge>
      <bpmndi:BPMNEdge id="f4_di" bpmnElement="f4"><di:waypoint x="510" y="200" /><di:waypoint x="580" y="200" /><bpmndi:BPMNLabel><dc:Bounds x="520" y="172" width="22" height="14" /></bpmndi:BPMNLabel></bpmndi:BPMNEdge>
      <bpmndi:BPMNEdge id="f5_di" bpmnElement="f5"><di:waypoint x="680" y="200" /><di:waypoint x="740" y="200" /></bpmndi:BPMNEdge>
      <bpmndi:BPMNEdge id="f6_di" bpmnElement="f6"><di:waypoint x="790" y="240" /><di:waypoint x="790" y="300" /></bpmndi:BPMNEdge>
      <bpmndi:BPMNEdge id="f7_di" bpmnElement="f7"><di:waypoint x="790" y="380" /><di:waypoint x="790" y="440" /></bpmndi:BPMNEdge>
      <bpmndi:BPMNEdge id="f8_di" bpmnElement="f8"><di:waypoint x="790" y="520" /><di:waypoint x="790" y="580" /></bpmndi:BPMNEdge>
      <bpmndi:BPMNEdge id="f9_di" bpmnElement="f9"><di:waypoint x="485" y="175" /><di:waypoint x="485" y="76" /><bpmndi:BPMNLabel><dc:Bounds x="500" y="118" width="46" height="14" /></bpmndi:BPMNLabel></bpmndi:BPMNEdge>
      <bpmndi:BPMNEdge id="f10_di" bpmnElement="f10"><di:waypoint x="485" y="225" /><di:waypoint x="485" y="335" /><bpmndi:BPMNLabel><dc:Bounds x="500" y="272" width="52" height="14" /></bpmndi:BPMNLabel></bpmndi:BPMNEdge>
      <bpmndi:BPMNEdge id="f11_di" bpmnElement="f11"><di:waypoint x="460" y="360" /><di:waypoint x="400" y="360" /><bpmndi:BPMNLabel><dc:Bounds x="408" y="340" width="52" height="14" /></bpmndi:BPMNLabel></bpmndi:BPMNEdge>
      <bpmndi:BPMNEdge id="f12_di" bpmnElement="f12"><di:waypoint x="350" y="320" /><di:waypoint x="350" y="240" /></bpmndi:BPMNEdge>
      <bpmndi:BPMNEdge id="f13_di" bpmnElement="f13"><di:waypoint x="510" y="360" /><di:waypoint x="620" y="360" /><bpmndi:BPMNLabel><dc:Bounds x="530" y="340" width="62" height="14" /></bpmndi:BPMNLabel></bpmndi:BPMNEdge>
    </bpmndi:BPMNPlane>
  </bpmndi:BPMNDiagram>
</bpmn:definitions>`;
