import type { Meta, StoryObj } from '@storybook/angular-vite';
import { moduleMetadata } from '@storybook/angular-vite';
import { SharedModule } from '@shared/shared.module';
import type { CatalogEntry } from '../../../models/rule/rule.model';
import { atomicNode, groupNode, notNode } from '../../../models/setup/condition-tree';
import { ParamFieldComponent } from '../param-form/param-field.component';
import { ParamFormComponent } from '../param-form/param-form.component';
import { ConditionDetailComponent } from './condition-detail.component';
import { ConditionListComponent } from './condition-list.component';

const catalog: CatalogEntry[] = [{ evaluator: 'RSI_THRESHOLD', concept: 'MOMENTUM', description: '', conditionals: [], facts: [], params: [{ name: 'period', kind: 'integer', min: 2, max: 100, default: 14, step: null, values: [], required: false, defaultValue: 14 }] }];
const trend = atomicNode('trend', 'RSI_THRESHOLD', { period: 50 }, 'H4');
const entryGroup = groupNode('entry', 'OR', [atomicNode('rsi', 'RSI_THRESHOLD', { period: 14 }), notNode('no_chop', atomicNode('chop', 'RSI_THRESHOLD', { period: 20 }))]);
const deep = groupNode('root', 'AND', [trend, entryGroup]);

const meta: Meta<ConditionListComponent> = {
  title: 'TradeBot/Rule/ConditionList',
  component: ConditionListComponent,
  decorators: [moduleMetadata({ imports: [SharedModule], declarations: [ConditionListComponent, ConditionDetailComponent, ParamFormComponent, ParamFieldComponent] })],
  args: { catalog, issues: [], selectedId: null },
};
export default meta;
type Story = StoryObj<ConditionListComponent>;

export const Empty: Story = { args: { root: null } };
export const Nested: Story = { args: { root: deep, selectedId: entryGroup.id } };
export const WithIssue: Story = { args: { root: deep, issues: [{ nodeId: trend.id, message: 'period phải ≥ 2' }] } };
