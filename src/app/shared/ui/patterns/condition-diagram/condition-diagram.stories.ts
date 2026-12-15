import type { Meta, StoryObj } from '@storybook/angular-vite';
import { moduleMetadata } from '@storybook/angular-vite';
import { SharedModule } from '@shared/shared.module';
import type { DiagramEdge, DiagramNode } from './condition-diagram.models';
import { ConditionDiagramComponent } from './condition-diagram.component';

const n = (id: string, kind: DiagramNode['kind'], title: string, subtitle = '', invalid = false): DiagramNode => ({ id, kind, title, subtitle, invalid });
const nodes: DiagramNode[] = [n('r', 'AND', 'AND', '3 điều kiện'), n('a', 'LEAF', 'RSI_THRESHOLD', 'period=14'), n('b', 'OR', 'OR', '2 điều kiện'), n('c', 'NOT', 'NOT', ''), n('d', 'LEAF', 'PRICE_MA', 'period=200'), n('e', 'LEAF', 'ATR', 'period=14'), n('f', 'REF', 'trend_up', 'v2')];
const edges: DiagramEdge[] = [['r', 'a'], ['r', 'b'], ['r', 'c'], ['b', 'd'], ['b', 'e'], ['c', 'f']].map(([s, t]) => ({ id: `${s}-${t}`, source: s, target: t }));

const meta: Meta<ConditionDiagramComponent> = {
  title: 'Shared/Patterns/ConditionDiagram',
  component: ConditionDiagramComponent,
  decorators: [moduleMetadata({ imports: [SharedModule] })],
};
export default meta;
type Story = StoryObj<ConditionDiagramComponent>;

export const WithData: Story = { args: { nodes, edges } };
export const Empty: Story = { args: { nodes: [], edges: [] } };
export const InvalidNode: Story = { args: { nodes: nodes.map((x) => (x.id === 'd' ? { ...x, invalid: true } : x)), edges, selectedId: 'a' } };
export const DarkTheme: Story = { args: { nodes, edges }, parameters: { backgrounds: { default: 'dark' } }, globals: { theme: 'dark' } };
