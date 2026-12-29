export const DEVTOOL_MODDLE = {
  name: 'DevTool',
  uri: 'urn:devtool:flow',
  prefix: 'dt',
  xml: { tagAlias: 'lowerCase' },
  types: [
    {
      name: 'Node',
      extends: ['bpmn:FlowNode'],
      properties: [
        { name: 'block', isAttr: true, type: 'String' },
        { name: 'aiTask', isAttr: true, type: 'Boolean' },
        { name: 'provider', isAttr: true, type: 'String' },
        { name: 'model', isAttr: true, type: 'String' },
        { name: 'modelRole', isAttr: true, type: 'String' },
        { name: 'retry', isAttr: true, type: 'Integer' },
        { name: 'maxRounds', isAttr: true, type: 'Integer' },
        { name: 'retryDelays', isAttr: true, type: 'String' },
        { name: 'maxWaitMinutes', isAttr: true, type: 'Integer' },
      ],
    },
    {
      name: 'Branch',
      extends: ['bpmn:SequenceFlow'],
      properties: [
        { name: 'when', isAttr: true, type: 'String' },
        { name: 'condition', isAttr: true, type: 'String' },
        { name: 'order', isAttr: true, type: 'Integer' },
      ],
    },
  ],
};
